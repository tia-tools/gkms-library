/**
 * One put, get or listing, for the image side (`images/r2.py`), which keeps its own retries and order:
 *
 *     bun src/r2-object.ts put <bucket> <key> <file> <content type> <cache control>
 *     bun src/r2-object.ts get <bucket> <key> <file>
 *     bun src/r2-object.ts list <bucket> [<prefix>]      # every key under the prefix: {"count": N, "keys": [...]} on stdout
 *
 * Exits 0 when it worked, 1 with the reason on stderr when it did not, 2 on bad usage, and 3 when
 * this machine cannot list at all (no key pair, or half of one), which no retry would change. The
 * way in, S3 key pair or Wrangler login, is `r2.ts`'s; a listing needs the key pair.
 */

import { getOnce, listingOutput, listOnce, putOnce, realIo, s3AccessFrom } from "./r2.ts";

const USAGE = "usage: bun src/r2-object.ts put <bucket> <key> <file> <content type> <cache control> | get <bucket> <key> <file> | list <bucket> [<prefix>]";

type Command =
  | { verb: "put"; bucket: string; key: string; file: string; contentType: string; cacheControl: string }
  | { verb: "get"; bucket: string; key: string; file: string }
  | { verb: "list"; bucket: string; prefix: string };

/** `list <bucket> [<prefix>]`, or undefined. */
function parseList(args: readonly string[]): Command | undefined {
  const [, bucket = "", prefix = "", ...extra] = args;
  return bucket !== "" && extra.length === 0 ? { verb: "list", bucket, prefix } : undefined;
}

/** `put <bucket> <key> <file> <content type> <cache control>` or `get <bucket> <key> <file>`, or undefined. */
function parseObject(args: readonly string[]): Command | undefined {
  const [verb, bucket = "", key = "", file = "", ...rest] = args;
  if (bucket === "" || key === "" || file === "") return undefined;
  if (verb === "get" && rest.length === 0) return { verb, bucket, key, file };
  const [contentType = "", cacheControl = "", ...extra] = rest;
  if (verb === "put" && contentType !== "" && cacheControl !== "" && extra.length === 0) return { verb, bucket, key, file, contentType, cacheControl };
  return undefined;
}

/** The command the words name, or undefined when they name none. */
export function parse(args: readonly string[]): Command | undefined {
  return args[0] === "list" ? parseList(args) : parseObject(args);
}

/** Prints every key under the prefix (`listingOutput`); exit 3 when this machine cannot list at all. */
async function list(bucket: string, prefix: string): Promise<number> {
  let unable: string | undefined;
  try {
    if (s3AccessFrom(realIo.env) === undefined) unable = "listing a bucket needs the S3 key pair (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CLOUDFLARE_ACCOUNT_ID); Wrangler cannot list";
  } catch (e) {
    unable = e instanceof Error ? e.message : String(e);
  }
  if (unable !== undefined) {
    console.error(`list ${bucket}/${prefix} failed: ${unable}`);
    return 3;
  }
  const listed = await listOnce(bucket, prefix, realIo);
  if ("error" in listed) {
    console.error(`list ${bucket}/${prefix} failed: ${listed.error}`);
    return 1;
  }
  // Exit only once the whole listing is written: a pipe takes about 64 KB at a time, and exiting
  // right after an unawaited write cut a 330 KB output to between 82 KB and 139 KB.
  await new Promise<void>((resolve, reject) => process.stdout.write(listingOutput(listed.keys), (e) => (e ? reject(e) : resolve())));
  return 0;
}

async function main(args: readonly string[]): Promise<number> {
  const command = parse(args);
  if (command === undefined) {
    console.error(USAGE);
    return 2;
  }
  if (command.verb === "list") return list(command.bucket, command.prefix);
  let error: string | undefined;
  try {
    error = command.verb === "put" ? await putOnce({ key: command.key, file: command.file, contentType: command.contentType, cacheControl: command.cacheControl }, command.bucket, realIo) : await getOnce(command.bucket, command.key, command.file, realIo);
  } catch (e) {
    // A configuration error from r2.ts, such as a half-set key pair: its message names variables, never their values.
    error = e instanceof Error ? e.message : String(e);
  }
  if (error !== undefined) console.error(`${command.verb} ${command.bucket}/${command.key} failed: ${error}`);
  return error === undefined ? 0 : 1;
}

if (import.meta.main) process.exit(await main(Bun.argv.slice(2)));
