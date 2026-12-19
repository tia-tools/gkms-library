/**
 * Builds the entries of the customized text file (formats/skill-card-customized-texts.v1.ts): for
 * each card the skill card file lists with customization kinds, its text with every combination of
 * their steps. Pure. Throws, naming the card, on anything it cannot write as the game would.
 */

import type { SkillCard } from "../../formats/skill-cards.v1.ts";
import type { CustomizedCard, CustomizedText } from "../../formats/skill-card-customized-texts.v1.ts";
import type { RawGrowEffect, RawProduceCard, SkillCardTables } from "../tables.ts";
import { type Customized, customizer, isNumberKind, piecesOf, uniqueMap } from "./customize.ts";
import { textLines } from "./texts.ts";

type Listed = Pick<SkillCard, "id" | "upgrade"> & { customization: { kinds: readonly { id: string; steps: readonly { step: number }[] }[] } };
export type CustomizedTextTables = Pick<SkillCardTables, "cards" | "customizes" | "growEffects" | "examEffects" | "examTriggers" | "statusEnchants" | "labels">;

/** Every combination of one step, or none (0), of each kind; the first is none of any. */
export function combinations(last: readonly number[]): number[][] {
  return last.reduce<number[][]>((all, count) => all.flatMap((steps) => Array.from({ length: count + 1 }, (_, step) => [...steps, step])), [[]]);
}

/** Finds the grow effects of one step of a customization, which stands in place of the step before it. */
function growFinder({ customizes, growEffects }: CustomizedTextTables): (id: string, step: number, where: string) => RawGrowEffect[] {
  const grows = uniqueMap(growEffects.map((grow) => [grow.id, grow]), "ProduceCardGrowEffect");
  const steps = uniqueMap(customizes.map((row) => [`${row.id} step ${row.customizeCount}`, row.produceCardGrowEffectIds]), "ProduceCardCustomize");
  return (id, step, where) => {
    const ids = steps.get(`${id} step ${step}`);
    if (ids === undefined || ids.length === 0) throw new Error(`${where}: ${id} step ${step} does nothing`);
    return ids.map((growId) => {
      const grow = grows.get(growId);
      if (grow === undefined) throw new Error(`${where}: ${growId} is not in ProduceCardGrowEffect`);
      return grow;
    });
  };
}

/** A kind's last step; throws unless its steps are 1, 2, … up to it. */
function lastStep(kind: Listed["customization"]["kinds"][number], where: string): number {
  const steps = kind.steps.map(({ step }) => step).toSorted((a, b) => a - b);
  if (steps.length === 0 || steps.some((step, i) => step !== i + 1)) throw new Error(`${where}: the steps of ${kind.id} are ${steps.join() || "none"}`);
  return steps.length;
}

export function buildCustomizedTexts(cards: readonly Listed[], tables: CustomizedTextTables): CustomizedCard[] {
  const growsOf = growFinder(tables);
  const rows = new Map(tables.cards.map((row) => [`${row.id} level ${row.upgradeCount}`, row]));
  const write = customizer(tables);

  function textWith(row: RawProduceCard, kinds: readonly { id: string }[], taken: readonly number[], where: string): CustomizedText {
    const grows = kinds.flatMap(({ id }, i) => {
      const step = taken[i] ?? 0;
      return step === 0 ? [] : growsOf(id, step, where);
    });
    const start: Customized = { pieces: piecesOf(row.produceDescriptions, where), stamina: row.stamina };
    const done = [...grows.filter((grow) => !isNumberKind(grow)), ...grows.filter(isNumberKind)].reduce((card, grow) => write(card, grow, where), start);
    return { steps: [...taken], stamina: done.stamina, lines: textLines(done.pieces, where) };
  }

  return cards
    .filter((card) => card.customization.kinds.length > 0)
    .map(({ id, upgrade, customization }) => {
      const where = `${id} level ${upgrade}`;
      const row = rows.get(where);
      if (row === undefined) throw new Error(`${where}: not a ProduceCard row`);
      const kinds = customization.kinds.map((kind) => ({ id: kind.id, last: lastStep(kind, where) }));
      const taken = combinations(kinds.map(({ last }) => last)).slice(1);
      return { id, upgrade, kinds, texts: taken.map((combination) => textWith(row, kinds, combination, `${where} with ${combination.join("/")}`)) };
    });
}
