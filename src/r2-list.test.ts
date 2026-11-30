import { describe, expect, test } from "bun:test";
import { type Io, listOnce, parseListPage, s3ListRequest } from "./r2.ts";

const ACCOUNT = "0123456789abcdef0123456789abcdef";
const S3_ENV = { R2_ACCESS_KEY_ID: "key-id", R2_SECRET_ACCESS_KEY: "secret", CLOUDFLARE_ACCOUNT_ID: ACCOUNT };
const ACCESS = { host: `${ACCOUNT}.r2.cloudflarestorage.com`, keys: { accessKeyId: "key-id", secretAccessKey: "secret" } };

const page = (keys: string[], next?: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>gkms-library</Name>` +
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
    expect(later.url).toBe(`https://${ACCOUNT}.r2.cloudflarestorage.com/gkms-library-masters?continuation-token=tok%2Ben%2F%3D&list-type=2&prefix=`);
  });
});

describe("parseListPage", () => {
  test("reads each key, decoding XML's entities, and the token of the next page", () => {
    expect(parseListPage(page(["img/w48/a.webp", "img/w48/b&amp;c.webp"], "next-1"))).toEqual({ keys: ["img/w48/a.webp", "img/w48/b&c.webp"], next: "next-1" });
    expect(parseListPage(page([]))).toEqual({ keys: [], next: undefined });
  });

  test("a reply that is not a listing, or a truncated one with no token, is an error, never an empty bucket", () => {
    expect(() => parseListPage("<Error><Code>AccessDenied</Code></Error>")).toThrow("not a ListBucketResult");
    expect(() => parseListPage(page(["a"]).replace("<IsTruncated>false", "<IsTruncated>true"))).toThrow("no NextContinuationToken");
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
