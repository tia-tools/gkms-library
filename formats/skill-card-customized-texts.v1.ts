/**
 * Format `skill-card-customized-texts`, version 1: what each released skill card of 学園アイドルマスター
 * does once it is customized, at every upgrade level that can be. It completes the format
 * `skill-card-texts`, which has the same cards without a customization.
 *
 * A card has one text for each combination of steps of its customization kinds, past the number the
 * game lets a card take as well: that limit is `customization.limit` in the format `skill-cards`.
 *
 * `parse` checks shape, uniqueness and that no combination is missing; not order, nor that the ids
 * are those of `skill-cards`.
 *
 * A format is the shape of a published file; this file is both its types and its check, and it never
 * changes once published: a change of shape is a new version number in a new file
 * (docs/adr/0005). An app copies this file verbatim and checks downloaded data with `parse`.
 * It imports nothing but Valibot (major version 1).
 */

import * as v from "valibot";

/** One line of a card's text, as in the format `skill-card-texts`. */
export const TextLine = v.strictObject({
  /** Whether the game starts the line with its ・. */
  bullet: v.boolean(),
  /** The line's pieces in order, to be joined without a space. A number stands alone (元気, +, 4). */
  pieces: v.pipe(v.array(v.pipe(v.string(), v.regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u, "a piece is empty or holds a line break or another control character"))), v.minLength(1)),
});
export type TextLine = v.InferOutput<typeof TextLine>;

const wholeNumber = v.pipe(v.number(), v.integer(), v.minValue(0));

/** The card with one combination of steps. */
export const CustomizedText = v.strictObject({
  /** The step each kind of `kinds` is at, in their order; 0 when the card does not have that kind. */
  steps: v.array(wholeNumber),
  /** The stamina it costs, which 元気 pays first. Any other cost is the text's own first line. */
  stamina: wholeNumber,
  lines: v.pipe(v.array(TextLine), v.minLength(1)),
});
export type CustomizedText = v.InferOutput<typeof CustomizedText>;

/** A customization kind (a ProduceCardCustomize id, as in `skill-cards`) and its last step. */
export const Kind = v.strictObject({ id: v.pipe(v.string(), v.minLength(1)), last: v.pipe(v.number(), v.integer(), v.minValue(1)) });

/** One skill card at one upgrade level: a ProduceCard id at upgradeCount 1 (+), 2 (++), … */
export const CustomizedCard = v.pipe(
  v.strictObject({
    id: v.pipe(v.string(), v.minLength(1)),
    upgrade: wholeNumber,
    /** In the order of the card's kinds in `skill-cards`. */
    kinds: v.pipe(v.array(Kind), v.minLength(1)),
    /** Every combination but the one of all zeros, which is the card's text in `skill-card-texts`. */
    texts: v.array(CustomizedText),
  }),
  v.check(({ kinds }) => new Set(kinds.map((kind) => kind.id)).size === kinds.length, "a customization kind appears twice"),
  v.check(({ kinds, texts }) => texts.every(({ steps }) => steps.length === kinds.length && steps.every((step, i) => step <= (kinds[i]?.last ?? -1)) && steps.some((step) => step > 0)), "a text's steps are not steps of the card's kinds"),
  v.check(({ texts }) => new Set(texts.map(({ steps }) => steps.join())).size === texts.length, "a combination of steps appears twice"),
  v.check(({ kinds, texts }) => texts.length === kinds.reduce((count, kind) => count * (kind.last + 1), 1) - 1, "a combination of steps is missing"),
);
export type CustomizedCard = v.InferOutput<typeof CustomizedCard>;

export const SkillCardCustomizedTextsFile = v.strictObject({
  formatVersion: v.literal(1),
  /** In the order of the format `skill-cards`, without the cards that cannot be customized. */
  cards: v.pipe(
    v.array(CustomizedCard),
    v.minLength(1, "the list is empty"),
    v.check((cards) => new Set(cards.map((card) => `${card.id} ${card.upgrade}`)).size === cards.length, "a card id appears twice at one upgrade level"),
  ),
});
export type SkillCardCustomizedTextsFile = v.InferOutput<typeof SkillCardCustomizedTextsFile>;

/** The checked file, or a thrown error naming the place of the first bad value. */
export function parse(data: unknown): SkillCardCustomizedTextsFile {
  const result = v.safeParse(SkillCardCustomizedTextsFile, data);
  if (result.success) return result.output;
  const issue = result.issues[0];
  throw new Error(`skill-card-customized-texts v1: ${v.getDotPath(issue) ?? "(file)"}: ${issue.message}`);
}
