/**
 * Builds the entries of the customized text file (formats/skill-card-customized-texts.v1.ts): for
 * each card the skill card file lists with customization kinds, its text with every combination of
 * their steps. Pure. Throws, naming the card, on anything it cannot write as the game would.
 */

import type { SkillCard } from "../../formats/skill-cards.v1.ts";
import type { CustomizedCard, CustomizedText } from "../../formats/skill-card-customized-texts.v1.ts";
import type { RawGrowEffect, RawProduceCard, SkillCardTables } from "../tables.ts";
import { type Customized, customizer, isNumberKind, piecesOf } from "./customize.ts";
import { textLines } from "./texts.ts";

type Listed = Pick<SkillCard, "id" | "upgrade"> & { customization: { kinds: readonly { id: string; steps: readonly { step: number }[] }[] } };
export type CustomizedTextTables = Pick<SkillCardTables, "cards" | "customizes" | "growEffects" | "examEffects" | "examTriggers" | "statusEnchants" | "labels">;

/** Every combination of one step, or none (0), of each kind; the first is none of any. */
export function combinations(last: readonly number[]): number[][] {
  return last.reduce<number[][]>((all, count) => all.flatMap((steps) => Array.from({ length: count + 1 }, (_, step) => [...steps, step])), [[]]);
}

/** The grow effects of each step of each customization, by `<id> <step>`. A step replaces the one before it. */
function growsByStep({ customizes, growEffects }: CustomizedTextTables): Map<string, RawGrowEffect[]> {
  const grows = new Map(growEffects.map((grow) => [grow.id, grow]));
  return new Map(
    customizes.map((row) => [
      `${row.id} ${row.customizeCount}`,
      row.produceCardGrowEffectIds.map((id) => {
        const grow = grows.get(id);
        if (grow === undefined) throw new Error(`${row.id} step ${row.customizeCount}: ${id} is not in ProduceCardGrowEffect`);
        return grow;
      }),
    ]),
  );
}

export function buildCustomizedTexts(cards: readonly Listed[], tables: CustomizedTextTables): CustomizedCard[] {
  const steps = growsByStep(tables);
  const rows = new Map(tables.cards.map((row) => [`${row.id} level ${row.upgradeCount}`, row]));
  const write = customizer(tables);

  function textWith(row: RawProduceCard, kinds: readonly { id: string }[], taken: readonly number[], where: string): CustomizedText {
    const grows = kinds.flatMap(({ id }, i) => {
      const step = taken[i] ?? 0;
      const found = step === 0 ? [] : steps.get(`${id} ${step}`);
      if (found === undefined) throw new Error(`${where}: ${id} has no step ${step}`);
      return found;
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
      const kinds = customization.kinds.map((kind) => ({ id: kind.id, last: Math.max(...kind.steps.map(({ step }) => step)) }));
      const taken = combinations(kinds.map(({ last }) => last)).slice(1);
      return { id, upgrade, kinds, texts: taken.map((combination) => textWith(row, kinds, combination, `${where} with ${combination.join("/")}`)) };
    });
}
