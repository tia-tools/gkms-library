/**
 * Reads a published file from a site: the public address, or a local directory that mirrors the
 * public bucket (out/site). The only module the commands read published files through.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FORMATS, parse as parseLatestV1 } from "../formats/latest.v1.ts";
import { type Latest, parse as parseLatest } from "../formats/latest.v2.ts";

/** The pointer, which names every format. */
export const POINTER_PATH = "data/latest.v2.json";
/** The pointer of before there were more than four formats, for the apps that read it; it names those four. */
export const POINTER_V1_PATH = "data/latest.v1.json";

function isAddress(site: string): boolean {
  return site.startsWith("https://") || site.startsWith("http://");
}

/**
 * The text of `path` at `site`, or null when it is not there. At an address, only 200 and 404 are
 * answers, and the request carries a query string of its own, because the address's cache remembers
 * a 404 for minutes after the file is uploaded (docs/adr/0003, addendum of 2026-11-10).
 */
export async function readSiteText(site: string, path: string, bust: string = String(Date.now())): Promise<string | null> {
  if (!isAddress(site)) {
    const file = join(site, path);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  }
  const res = await fetch(`${site.replace(/\/$/, "")}/${path}?run=${bust}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${site}/${path}: HTTP ${res.status}`);
  return res.text();
}

/**
 * The site's pointer, checked against its format; null when the site has none yet. A site published
 * before version 2 has only version 1, whose entries are the same.
 */
export async function readPointer(site: string): Promise<Latest | null> {
  const text = await readSiteText(site, POINTER_PATH);
  if (text !== null) return parseLatest(JSON.parse(text));
  const older = await readSiteText(site, POINTER_V1_PATH);
  return older === null ? null : { pointerVersion: 2, files: parseLatestV1(JSON.parse(older)).files };
}

/** A file's text: indented, since a person opens a pointer. */
const indented = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/**
 * Both pointer files of one pointer, by path, in the order they are uploaded. Version 2 is first
 * because the next run works from it: should the upload stop between the two, that run finds the
 * releases already named, and only moves version 1. Version 1 names only the formats it can, or is
 * left out when there is none.
 */
export function pointerFiles(pointer: Latest): Map<string, string> {
  const names: readonly string[] = FORMATS;
  const old = pointer.files.filter((file) => names.includes(file.format));
  const files = new Map([[POINTER_PATH, indented(pointer)]]);
  if (old.length > 0) files.set(POINTER_V1_PATH, indented(parseLatestV1({ pointerVersion: 1, files: old })));
  return files;
}
