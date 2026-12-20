/**
 * Writes one object to an R2 bucket, reads one, or lists a bucket's keys: the only module that
 * touches a bucket. `images/r2.py` reaches it through `src/r2-object.ts`.
 *
 * Two ways in, chosen by the environment (`s3AccessFrom`):
 * - With `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `CLOUDFLARE_ACCOUNT_ID` set (the unattended
 *   run), it calls R2's S3-compatible API itself, signed with that key pair (`sigv4.ts`). That pair
 *   belongs to a token that may write only the library's two buckets: Cloudflare's main API, which
 *   Wrangler uses, refuses such a token (403, code 10000), and only the S3 API accepts it (per
 *   docs/plans/EXECPLAN_LIBRARY_ALONE.md, L37 and L38).
 * - Otherwise (a person's machine), `bunx wrangler r2 object put|get` with that person's Wrangler login.
 *   Wrangler cannot list a bucket, so a listing needs the key pair (#40).
 *
 * R2 sometimes fails one put with a transient error (about 1 in 40 during the first image upload),
 * so `put` tries a failed attempt again after each wait, then throws the last failure.
 */

import { canonicalQuery, encodePath, sha256Hex, sign, type SigningKeys } from "./sigv4.ts";

export const PUBLIC_BUCKET = "gkms-library";
export const RETRY_WAITS_MS: readonly number[] = [5_000, 20_000];
/** R2's region for the S3 API, per Cloudflare's "S3 API compatibility" page. */
export const R2_REGION = "auto";

export interface PutRequest {
  key: string;
  file: string;
  contentType: string;
  cacheControl: string;
}

export interface S3Access {
  /** `<account id>.r2.cloudflarestorage.com`. */
  host: string;
  keys: SigningKeys;
}

export type Env = Record<string, string | undefined>;

/**
 * The S3 key pair from the environment, or undefined when neither key is set. An empty value counts
 * as unset, since GitHub passes a missing secret as "". Half a configuration throws, rather than
 * quietly falling back to Wrangler and failing later in a less clear way.
 */
export function s3AccessFrom(env: Env): S3Access | undefined {
  const value = (name: string): string | undefined => (env[name] ?? "") === "" ? undefined : env[name];
  const accessKeyId = value("R2_ACCESS_KEY_ID");
  const secretAccessKey = value("R2_SECRET_ACCESS_KEY");
  const accountId = value("CLOUDFLARE_ACCOUNT_ID");
  if (accessKeyId === undefined && secretAccessKey === undefined) return undefined;
  const missing = [accessKeyId === undefined ? "R2_ACCESS_KEY_ID" : "", secretAccessKey === undefined ? "R2_SECRET_ACCESS_KEY" : "", accountId === undefined ? "CLOUDFLARE_ACCOUNT_ID" : ""].filter((name) => name !== "");
  if (accessKeyId === undefined || secretAccessKey === undefined || accountId === undefined) throw new Error(`the S3 key pair is half set: ${missing.join(", ")} missing`);
  if (!/^[0-9a-f]{32}$/.test(accountId)) throw new Error("CLOUDFLARE_ACCOUNT_ID is not a Cloudflare account id (32 hexadecimal characters)");
  return { host: `${accountId}.r2.cloudflarestorage.com`, keys: { accessKeyId, secretAccessKey } };
}

export interface HttpRequest {
  url: string;
  method: "PUT" | "GET";
  headers: Record<string, string>;
}

/** A path-style PutObject with the Content-Type and the Cache-Control stored with the object. */
export function s3PutRequest(access: S3Access, bucket: string, request: PutRequest, body: Uint8Array, now: Date): HttpRequest {
  const path = encodePath(`/${bucket}/${request.key}`);
  const headers = sign({ method: "PUT", host: access.host, path, headers: { "content-type": request.contentType, "cache-control": request.cacheControl }, payloadSha256: sha256Hex(body) }, access.keys, R2_REGION, now);
  return { url: `https://${access.host}${path}`, method: "PUT", headers };
}

export function s3GetRequest(access: S3Access, bucket: string, key: string, now: Date): HttpRequest {
  const path = encodePath(`/${bucket}/${key}`);
  const headers = sign({ method: "GET", host: access.host, path, headers: {}, payloadSha256: sha256Hex("") }, access.keys, R2_REGION, now);
  return { url: `https://${access.host}${path}`, method: "GET", headers };
}

/** One page of a ListObjectsV2 of the keys under `prefix`; `token` is the previous page's NextContinuationToken. */
export function s3ListRequest(access: S3Access, bucket: string, prefix: string, token: string | undefined, now: Date): HttpRequest {
  const path = encodePath(`/${bucket}`);
  const query = canonicalQuery({ "list-type": "2", ...(prefix === "" ? {} : { prefix }), ...(token === undefined ? {} : { "continuation-token": token }) });
  const headers = sign({ method: "GET", host: access.host, path, query, headers: {}, payloadSha256: sha256Hex("") }, access.keys, R2_REGION, now);
  return { url: `https://${access.host}${path}?${query}`, method: "GET", headers };
}

/** A listing that cannot be read: its message is the library's own, safe to log. */
export class ListingError extends Error {}

const XML_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);
/** The one message for any reference that cannot be read: the reply's own text is never logged. */
const UNREADABLE_REFERENCE = "the listing holds a character reference it cannot read";

/** XML 1.0's Char production: tab, newline, carriage return, and the ranges without surrogates or U+FFFE/U+FFFF. */
const isXmlChar = (code: number): boolean => code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);

/** The code point a numeric reference (`#60`, `#x3C`) names, or undefined when it is not one. */
function codePointOf(name: string): number | undefined {
  const hex = /^#x([0-9a-fA-F]{1,6})$/.exec(name)?.[1];
  const decimal = /^#([0-9]{1,7})$/.exec(name)?.[1];
  const code = hex !== undefined ? Number.parseInt(hex, 16) : decimal !== undefined ? Number.parseInt(decimal, 10) : undefined;
  return code !== undefined && isXmlChar(code) ? code : undefined;
}

/** XML text with its five named entities and its numeric references decoded. Every `&` must begin one of those; anything else throws. */
function unescapeXml(text: string): string {
  return text.replace(/&([^;&]*);|&/g, (_whole, name: string | undefined) => {
    const code = name === undefined ? undefined : codePointOf(name);
    if (code !== undefined) return String.fromCodePoint(code);
    const named = name === undefined ? undefined : XML_ENTITIES.get(name);
    if (named === undefined) throw new ListingError(UNREADABLE_REFERENCE);
    return named;
  });
}

const count = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;

/** The key of each Contents, read block by block: every Contents closed, exactly one Key in each, and no Key outside them. */
function keysOf(body: string): string[] {
  const opened = count(body, /<Contents>/g);
  const blocks = [...body.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map((m) => m[1] ?? "");
  if (blocks.length !== opened || count(body, /<\/Contents>/g) !== opened) throw new ListingError("the listing has a Contents that is not closed");
  const keys = blocks.map((block) => {
    const inner = [...block.matchAll(/<Key>([^<]*)<\/Key>/g)];
    if (inner.length !== 1) throw new ListingError("the listing has a Contents without exactly one Key");
    return unescapeXml(inner[0]?.[1] ?? "");
  });
  if (count(body, /<Key>/g) !== keys.length) throw new ListingError("the listing has a Key outside its Contents");
  return keys;
}

/** The reply, trimmed, when it is one ListBucketResult from start to end with nothing S3 never sends (comments, CDATA, a DOCTYPE); otherwise it throws. */
function wholeListing(xml: string): string {
  const body = xml.trim();
  const root = body.slice(/^<\?xml[^>]*\?>/.exec(body)?.[0].length ?? 0).trimStart();
  if (!/^<ListBucketResult[\s>]/.test(root) || !body.endsWith("</ListBucketResult>")) throw new ListingError("the reply is not a whole ListBucketResult");
  if (/<!/.test(body)) throw new ListingError("the listing holds a comment, CDATA or a DOCTYPE");
  if (/<(Contents|Key|KeyCount|IsTruncated|NextContinuationToken)\s*\/>/.test(body)) throw new ListingError("the listing holds an element in a form S3 does not send");
  return body;
}

/**
 * The keys of one ListObjectsV2 page and the token of the next, or undefined on the last page. Only
 * a whole listing passes: it starts and ends as a ListBucketResult, says exactly once whether it is
 * truncated, has exactly one Key in each closed Contents, and as many as its KeyCount says when it
 * gives one. Anything
 * S3 never sends (comments, CDATA, a DOCTYPE) throws, as does a truncated page without a token: an
 * unreadable answer must never pass for an empty or partial bucket, which would send images to be
 * extracted and uploaded again.
 */
export function parseListPage(xml: string): { keys: string[]; next: string | undefined } {
  const body = wholeListing(xml);
  const truncated = [...body.matchAll(/<IsTruncated>([^<]*)<\/IsTruncated>/g)].map((m) => m[1]);
  if (truncated.length !== 1 || (truncated[0] !== "true" && truncated[0] !== "false")) throw new ListingError("the listing does not say once whether it is truncated");
  const keys = keysOf(body);
  if (count(body, /<KeyCount>/g) > 1) throw new ListingError("the listing gives more than one KeyCount");
  const keyCount = /<KeyCount>([^<]*)<\/KeyCount>/.exec(body)?.[1];
  if (keyCount !== undefined && (!/^\d+$/.test(keyCount) || Number(keyCount) !== keys.length)) throw new ListingError(`the listing's KeyCount does not match the ${keys.length} keys it holds`);
  if (truncated[0] === "false") return { keys, next: undefined };
  const next = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(body)?.[1];
  if (next === undefined) throw new ListingError("a truncated listing with no NextContinuationToken");
  return { keys, next: unescapeXml(next) };
}

/** What `r2-object.ts list` prints: one JSON line with the keys and their count, so a reader can tell a whole listing from one cut short. */
/** The bytes as UTF-8, refusing invalid sequences: a replacement character would turn a stored key into another. */
function utf8Strict(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ListingError("the listing is not valid UTF-8");
  }
}

export function listingOutput(keys: readonly string[]): string {
  return `${JSON.stringify({ count: keys.length, keys })}\n`;
}

export function putCommand(request: PutRequest, bucket: string = PUBLIC_BUCKET): string[] {
  return ["bunx", "wrangler", "r2", "object", "put", `${bucket}/${request.key}`, "--file", request.file, "--content-type", request.contentType, "--cache-control", request.cacheControl, "--remote"];
}

export function getCommand(bucket: string, key: string, file: string): string[] {
  return ["bunx", "wrangler", "r2", "object", "get", `${bucket}/${key}`, "--file", file, "--remote"];
}

/** Everything a put or a get does to the world, passed in so the tests need none of it. */
export interface Io {
  env: Env;
  /** Runs a command and resolves to its exit code. */
  run: (command: readonly string[]) => Promise<number>;
  fetch: (url: string, init: { method: string; headers: Record<string, string>; body?: Uint8Array }) => Promise<Response>;
  readFile: (path: string) => Promise<Uint8Array>;
  writeFile: (path: string, data: Uint8Array) => Promise<void>;
  now: () => Date;
}

export const realIo: Io = {
  env: process.env,
  run: async (command) => Bun.spawn([...command], { stdout: "ignore", stderr: "inherit" }).exited,
  fetch: async (url, init) => fetch(url, init),
  readFile: async (path) => Bun.file(path).bytes(),
  writeFile: async (path, data) => {
    await Bun.write(path, data, { createPath: true });
  },
  now: () => new Date(),
};

/**
 * What went wrong, for the log: the HTTP status and R2's error code, nothing else. The body is not
 * echoed, since an S3 error body can carry request details such as the access key id, and an
 * exception's message can carry the endpoint, which names the account.
 */
export async function failure(response: Response): Promise<string> {
  let body = "";
  try {
    body = await response.text();
  } catch {
    // A body that cannot be read says nothing more; its error may name the endpoint.
  }
  const code = /<Code>([A-Za-z0-9]{1,64})<\/Code>/.exec(body)?.[1];
  return code === undefined ? `${response.status}` : `${response.status} ${code}`;
}

export function thrown(e: unknown): string {
  const code = typeof e === "object" && e !== null && "code" in e && typeof e.code === "string" && /^[A-Za-z0-9_]{1,64}$/.test(e.code) ? ` ${e.code}` : "";
  return `request failed (${e instanceof Error ? e.name : "error"}${code})`;
}

/** One attempt; resolves to undefined when it worked, or to what failed. */
export async function putOnce(request: PutRequest, bucket: string, io: Io): Promise<string | undefined> {
  const access = s3AccessFrom(io.env);
  if (access === undefined) {
    const code = await io.run(putCommand(request, bucket));
    return code === 0 ? undefined : `exit ${code}`;
  }
  const body = await io.readFile(request.file);
  const http = s3PutRequest(access, bucket, request, body, io.now());
  try {
    const response = await io.fetch(http.url, { method: http.method, headers: http.headers, body });
    return response.ok ? undefined : await failure(response);
  } catch (e) {
    return thrown(e);
  }
}

export async function getOnce(bucket: string, key: string, file: string, io: Io): Promise<string | undefined> {
  const access = s3AccessFrom(io.env);
  if (access === undefined) {
    const code = await io.run(getCommand(bucket, key, file));
    return code === 0 ? undefined : `exit ${code}`;
  }
  const http = s3GetRequest(access, bucket, key, io.now());
  try {
    const response = await io.fetch(http.url, { method: http.method, headers: http.headers });
    if (!response.ok) return await failure(response);
    await io.writeFile(file, new Uint8Array(await response.arrayBuffer()));
    return undefined;
  } catch (e) {
    return thrown(e);
  }
}

/**
 * Every key under `prefix`, page by page, or what failed. One attempt: the caller keeps its own
 * retries, as for a put. Without the key pair it fails at once, since Wrangler cannot list.
 */
export async function listOnce(bucket: string, prefix: string, io: Io): Promise<{ keys: string[] } | { error: string }> {
  const access = s3AccessFrom(io.env);
  if (access === undefined) return { error: "listing a bucket needs the S3 key pair (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CLOUDFLARE_ACCOUNT_ID); Wrangler cannot list" };
  const keys: string[] = [];
  const seen = new Set<string>();
  let token: string | undefined;
  do {
    const http = s3ListRequest(access, bucket, prefix, token, io.now());
    let response: Response;
    try {
      response = await io.fetch(http.url, { method: http.method, headers: http.headers });
    } catch (e) {
      return { error: thrown(e) };
    }
    // A listing page is 200 or nothing: a 206 would be part of one.
    if (response.status !== 200) return { error: await failure(response) };
    let page: { keys: string[]; next: string | undefined };
    try {
      page = parseListPage(utf8Strict(await response.arrayBuffer()));
    } catch (e) {
      // Only the parser's own messages are logged; a failed body read goes the way of any thrown error.
      return { error: e instanceof ListingError ? e.message : thrown(e) };
    }
    keys.push(...page.keys);
    if (page.next !== undefined && seen.has(page.next)) return { error: "the listing repeated its continuation token" };
    if (page.next !== undefined) seen.add(page.next);
    token = page.next;
  } while (token !== undefined);
  return { keys };
}

const sleepMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function put(request: PutRequest, bucket: string = PUBLIC_BUCKET, io: Io = realIo, sleep: (ms: number) => Promise<void> = sleepMs, waits: readonly number[] = RETRY_WAITS_MS): Promise<void> {
  let error = await putOnce(request, bucket, io);
  for (const wait of waits) {
    if (error === undefined) return;
    console.error(`put ${request.key} failed (${error}); trying again in ${wait / 1000} s`);
    await sleep(wait);
    error = await putOnce(request, bucket, io);
  }
  if (error !== undefined) throw new Error(`put ${request.key} failed (${error}) after ${waits.length + 1} attempts`);
}
