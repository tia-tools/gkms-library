/** Each data format's check, by name and version: what a release must pass to be published or compared. */

import { parse as parseIdols } from "../formats/idols.v1.ts";
import { parse as parseItems } from "../formats/items.v1.ts";
import { parse as parseCustomizedTexts } from "../formats/skill-card-customized-texts.v1.ts";
import { parse as parseSkillCardTexts } from "../formats/skill-card-texts.v1.ts";
import { parse as parseSkillCards } from "../formats/skill-cards.v1.ts";
import { parse as parseSupportCards } from "../formats/support-cards.v1.ts";
import type { FormatName } from "./release.ts";

const CHECKS: Readonly<Record<`${FormatName} v1`, (data: unknown) => unknown>> = {
  "idols v1": parseIdols,
  "items v1": parseItems,
  "skill-card-customized-texts v1": parseCustomizedTexts,
  "skill-card-texts v1": parseSkillCardTexts,
  "skill-cards v1": parseSkillCards,
  "support-cards v1": parseSupportCards,
};
const CHECK_BY_NAME = new Map(Object.entries(CHECKS));

/** Checks `text` as a release of `format` at `formatVersion`; throws naming the bad value, or the format it does not know. */
export function checkRelease(format: string, formatVersion: number, text: string): void {
  const check = CHECK_BY_NAME.get(`${format} v${formatVersion}`);
  if (check === undefined) throw new Error(`no check for ${format} v${formatVersion}`);
  check(JSON.parse(text));
}
