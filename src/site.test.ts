import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse as parseV1 } from "../formats/latest.v1.ts";
import { writeIfDifferent } from "./files.ts";
import { nextPointer } from "./release.ts";
import { pointerFiles, readPointer } from "./site.ts";

const root = mkdtempSync(join(tmpdir(), "site-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const built = (format: string) => ({ format, formatVersion: 1, text: format, entries: 1 });
const pointerOf = (...formats: string[]) => nextPointer(null, formats.map(built), new Date("2026-12-19T01:08:00Z")).pointer;
/** A site holding these files. */
function site(name: string, files: Iterable<[string, string]>): string {
  for (const [path, text] of files) writeIfDifferent(join(root, name, path), text);
  return join(root, name);
}

describe("pointerFiles", () => {
  test("version 2 names every format, version 1 only the four it can name, with the same entries", () => {
    const pointer = pointerOf("idols", "items", "skill-card-texts", "skill-cards", "support-cards");
    const files = pointerFiles(pointer);
    expect([...files.keys()]).toEqual(["data/latest.v1.json", "data/latest.v2.json"]);
    expect(JSON.parse(files.get("data/latest.v2.json") ?? "")).toEqual(pointer);
    expect(parseV1(JSON.parse(files.get("data/latest.v1.json") ?? ""))).toEqual(JSON.parse(JSON.stringify({ pointerVersion: 1, files: pointer.files.filter((f) => f.format !== "skill-card-texts") })));
  });

  test("leaves version 1 out when it would name nothing", () => {
    expect([...pointerFiles(pointerOf("skill-card-texts")).keys()]).toEqual(["data/latest.v2.json"]);
  });
});

describe("readPointer", () => {
  const pointer = pointerOf("idols", "skill-card-texts");
  const files = [...pointerFiles(pointer)];

  test("reads version 2, and version 1 from a site that has no other", async () => {
    expect(await readPointer(site("both", files))).toEqual(pointer);
    expect(await readPointer(site("older", files.slice(0, 1)))).toEqual(pointerOf("idols"));
  });

  test("is null for a site with none, and stops on a broken one, even beside a good version 1", async () => {
    expect(await readPointer(join(root, "empty"))).toBeNull();
    const broken = site("broken", [...files.slice(0, 1), ["data/latest.v2.json", "{}"]]);
    expect(await readPointer(broken).catch(String)).toContain("latest v2:");
  });
});
