import { describe, expect, test } from "bun:test";
import { failure, type Io, listingOutput, listOnce, parseListPage, s3ListRequest } from "./r2.ts";

const ACCOUNT = "0123456789abcdef0123456789abcdef";
const S3_ENV = { R2_ACCESS_KEY_ID: "key-id", R2_SECRET_ACCESS_KEY: "secret", CLOUDFLARE_ACCOUNT_ID: ACCOUNT };
const ACCESS = { host: `${ACCOUNT}.r2.cloudflarestorage.com`, keys: { accessKeyId: "key-id", secretAccessKey: "secret" } };

const page = (keys: string[], next?: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>gkms-library</Name><KeyCount>${keys.length}</KeyCount>` +
  keys.map((k) => `<Contents><Key>${k}</Key><Size>1</Size></Contents>`).join("") +
  `<IsTruncated>${next === undefined ? "false" : "true"}</IsTruncated>${next === undefined ? "" : `<NextContinuationToken>${next}</NextContinuationToken>`}</ListBucketResult>`;

/** A world answering each list request with the next of `responses`; records each request's URL. */
function world(env: Record<string, string>, responses: Response[]): { io: Io; urls: string[] } {
  const urls: string[] = [];
  const io: Io = {
    env,
    run: async () => {
      throw new Error("no command may run");
    },
    fetch: async (url) => {
      urls.push(url);
      const next = responses.shift();
      if (next === undefined) throw new Error("no more responses");
      return next;
    },
    readFile: async () => new Uint8Array(),
    writeFile: async () => {},
    now: () => new Date("2026-12-01T00:00:00Z"),
  };
  return { io, urls };
}

describe("s3ListRequest", () => {
  test("is a signed path-style ListObjectsV2 GET on the bucket, its query in canonical order on the wire", () => {
    const first = s3ListRequest(ACCESS, "gkms-library", "img/", undefined, new Date("2026-12-01T00:00:00Z"));
    expect(first.method).toBe("GET");
    expect(first.url).toBe(`https://${ACCOUNT}.r2.cloudflarestorage.com/gkms-library?list-type=2&prefix=img%2F`);
    expect(first.headers["authorization"]).toStartWith("AWS4-HMAC-SHA256 Credential=key-id/20261201/auto/s3/aws4_request");
    const later = s3ListRequest(ACCESS, "gkms-library-masters", "", "tok+en/=", new Date("2026-12-01T00:00:00Z"));
    expect(later.url).toBe(`https://${ACCOUNT}.r2.cloudflarestorage.com/gkms-library-masters?continuation-token=tok%2Ben%2F%3D&list-type=2`);
  });
});

describe("parseListPage", () => {
  test("reads each key, decoding XML's named and numeric entities, and the token of the next page", () => {
    expect(parseListPage(page(["img/w48/a.webp", "img/w48/b&amp;c.webp", "x&#60;y&#x3E;z"], "n&#43;1"))).toEqual({ keys: ["img/w48/a.webp", "img/w48/b&c.webp", "x<y>z"], next: "n+1" });
    expect(parseListPage(page([]))).toEqual({ keys: [], next: undefined });
    expect(parseListPage(page(["a"]).replace(/<KeyCount>\d+<\/KeyCount>/, ""))).toEqual({ keys: ["a"], next: undefined });
  });

  test("a reply that is not a whole listing is an error, never an empty or partial bucket", () => {
    const whole = page(["a", "b"]);
    const broken: Record<string, string> = {
      "an S3 error": "<Error><Code>AccessDenied</Code></Error>",
      "a body cut short": whole.slice(0, whole.indexOf("<Contents>", whole.indexOf("<Contents>") + 1)),
      "the marker only inside a comment": `<Error><!-- <ListBucketResult> --></Error>`,
      "a comment": whole.replace("<Name>", "<!-- x --><Name>"),
      "CDATA": whole.replace("<Key>a</Key>", "<Key><![CDATA[a]]></Key>"),
      "a DOCTYPE": whole.replace("<ListBucketResult", "<!DOCTYPE x><ListBucketResult"),
      "no IsTruncated": whole.replace("<IsTruncated>false</IsTruncated>", ""),
      "two IsTruncated": whole.replace("<IsTruncated>false</IsTruncated>", "<IsTruncated>false</IsTruncated><IsTruncated>true</IsTruncated>"),
      "an IsTruncated that is neither true nor false": whole.replace("<IsTruncated>false", "<IsTruncated>maybe"),
      "no closing tag": whole.replace("</ListBucketResult>", ""),
      "something before the root": `<Error><Code>X</Code></Error>${whole.replace(/^<\?xml[^>]*\?>/, "")}`,
      "a Contents without its Key": whole.replace("<Key>b</Key>", "").replace("<KeyCount>2</KeyCount>", ""),
      "a KeyCount that does not match": whole.replace("<KeyCount>2</KeyCount>", "<KeyCount>3</KeyCount>"),
      "an unknown entity": page(["a&nbsp;b"]),
      "an entity named after an object property": page(["a&constructor;b"]),
      "a bare ampersand": page(["a&b"]),
      "an unclosed Contents": whole.replace("<Size>1</Size></Contents><Contents>", "<Size>1</Size><Contents>"),
      "two keys in one Contents and none in the next": whole.replace("<Key>b</Key>", "").replace("<Key>a</Key>", "<Key>a</Key><Key>b</Key>"),
      "a KeyCount that is not a whole number": whole.replace("<KeyCount>2</KeyCount>", "<KeyCount>2.0</KeyCount>"),
      "a Contents left open at the end": whole.replace("<IsTruncated>", "<Contents><IsTruncated>"),
      "an empty-element Contents": page([]).replace("<IsTruncated>", "<Contents/><IsTruncated>").replace("<KeyCount>0</KeyCount>", ""),
      "an empty-element KeyCount": whole.replace("<KeyCount>2</KeyCount>", "<KeyCount/>"),
      "two KeyCounts": whole.replace("<KeyCount>2</KeyCount>", "<KeyCount>2</KeyCount><KeyCount>2</KeyCount>"),
      "a lone surrogate": page(["a&#xD800;b"]),
      "a character XML forbids": page(["a&#0;b"]),
      "a Key outside any Contents": whole.replace("<Name>", "<Key>stray</Key><Name>").replace("<KeyCount>2</KeyCount>", ""),
      "a truncated page with no token": whole.replace("<IsTruncated>false", "<IsTruncated>true"),
    };
    for (const [why, xml] of Object.entries(broken)) expect(() => parseListPage(xml), why).toThrow();
  });

  test("what an unreadable listing logs is the library's own wording, never text from the reply", () => {
    expect(() => parseListPage(page(["secret&zz;"]))).toThrow(/^the listing holds a character reference it cannot read$/);
  });
});

describe("listOnce", () => {
  test("follows the pages to the end and returns every key", async () => {
    const { io, urls } = world(S3_ENV, [new Response(page(["img/a.webp", "img/b.webp"], "t1")), new Response(page(["img/c.webp"]))]);
    expect(await listOnce("gkms-library", "img/", io)).toEqual({ keys: ["img/a.webp", "img/b.webp", "img/c.webp"] });
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("continuation-token=t1");
  });

  test("a refused page is the failure, with the status and R2's code only", async () => {
    const { io } = world(S3_ENV, [new Response(page(["img/a.webp"], "t1")), new Response("<Error><Code>AccessDenied</Code><Message>key-id</Message></Error>", { status: 403 })]);
    expect(await listOnce("gkms-library", "img/", io)).toEqual({ error: "403 AccessDenied" });
  });

  test("a page that is not valid UTF-8 is a failure, never a key with a replacement character", async () => {
    const bytes = new TextEncoder().encode(page(["img/a.webp"]));
    bytes[bytes.indexOf("a".charCodeAt(0), new TextDecoder().decode(bytes).indexOf("<Key>"))] = 0xff;
    const { io } = world(S3_ENV, [new Response(bytes)]);
    expect(await listOnce("gkms-library", "img/", io)).toEqual({ error: "the listing is not valid UTF-8" });
  });

  test("a page answered with any status but 200, a 206 included, is a failure", async () => {
    const { io } = world(S3_ENV, [new Response(page([]), { status: 206, headers: { "content-range": "bytes 0-10/100" } })]);
    expect(await listOnce("gkms-library", "img/", io)).toEqual({ error: "206" });
  });

  test("a 200 whose body cannot be read is a failure naming no detail of the error", async () => {
    const unreadable = new Response(new ReadableStream({ start: (c) => c.error(new Error(`socket closed by ${ACCOUNT}.r2.cloudflarestorage.com`)) }));
    const { io } = world(S3_ENV, [unreadable]);
    const listed = await listOnce("gkms-library", "img/", io);
    expect(listed).toEqual({ error: "request failed (Error)" });
  });

  test("a token that comes back again is a failure, not an endless loop", async () => {
    const { io } = world(S3_ENV, [new Response(page(["a"], "same")), new Response(page(["b"], "same"))]);
    expect(await listOnce("gkms-library", "", io)).toEqual({ error: "the listing repeated its continuation token" });
  });

  test("without the key pair it is a failure saying why: Wrangler cannot list a bucket", async () => {
    const { io, urls } = world({}, []);
    expect(await listOnce("gkms-library", "img/", io)).toEqual({ error: "listing a bucket needs the S3 key pair (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CLOUDFLARE_ACCOUNT_ID); Wrangler cannot list" });
    expect(urls).toEqual([]);
  });
});

describe("failure", () => {
  test("an error body that cannot be read gives the status only", async () => {
    const unreadable = new Response(new ReadableStream({ start: (c) => c.error(new Error("endpoint detail")) }), { status: 500 });
    expect(await failure(unreadable)).toBe("500");
  });
});

describe("listingOutput", () => {
  test("is one JSON line holding the keys and their count, so a reader can tell a whole listing from a cut one", () => {
    const out = listingOutput(["img/a.webp", "line\nbreak"]);
    expect(out.endsWith("\n")).toBe(true);
    expect(JSON.parse(out)).toEqual({ count: 2, keys: ["img/a.webp", "line\nbreak"] });
  });
});
