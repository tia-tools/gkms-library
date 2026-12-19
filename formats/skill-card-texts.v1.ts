/**
 * Format `skill-card-texts`, version 1: what each released skill card of 学園アイドルマスター does, as
 * the game writes it, at every upgrade level: its effect text, the stamina it costs, and whether a
 * deck may hold it twice. It lists the same cards and levels as the format `skill-cards`, in the same
 * order, and repeats none of that file's facts.
 *
 * Two levels of a card can have the same text and differ only in stamina, so an app that shows what a
 * level changes has to compare both. The text is kept in the pieces the game builds it from, in which
 * a number stands alone (元気, +, 4), so that two levels can be compared piece by piece.
 *
 * `parse` checks shape and uniqueness, not order, nor that the two files list the same cards.
 *
 * A format is the shape of a published file; this file is both its types and its check, and it never
 * changes once published: a change of shape is a new version number in a new file
 * (docs/adr/0005). An app copies this file verbatim and checks downloaded data with `parse`.
 * It imports nothing but Valibot (major version 1).
 */

import * as v from "valibot";

/** One line of a card's text. */
export const TextLine = v.strictObject({
  /** Whether the game starts the line with its ・. */
  bullet: v.boolean(),
  /**
   * The line's pieces in order, to be joined without a space. The game's no-line-break marks
   * (`<nobr>`) are left out. A piece is never empty and holds no line break, and a line has at least one.
   */
  pieces: v.pipe(v.array(v.pipe(v.string(), v.regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u, "a piece is empty or holds a line break or another control character"))), v.minLength(1)),
});
export type TextLine = v.InferOutput<typeof TextLine>;

/** One skill card at one upgrade level: a ProduceCard id at upgradeCount 0 (base), 1 (+), 2 (++), … */
export const SkillCardText = v.strictObject({
  id: v.pipe(v.string(), v.minLength(1)),
  upgrade: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /**
   * The stamina it costs, which 元気 pays first: the number in the green heart on the card, and not in
   * its text. 0 when it costs none. Any other cost is the text's own first line: 体力消費3 (paid past
   * any 元気, the red heart), 好調消費1ターン.
   */
  stamina: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** 重複不可: a deck may hold the card only once. */
  noDuplicates: v.boolean(),
  lines: v.pipe(v.array(TextLine), v.minLength(1)),
});
export type SkillCardText = v.InferOutput<typeof SkillCardText>;

export const SkillCardTextsFile = v.strictObject({
  formatVersion: v.literal(1),
  /** In the order of the format `skill-cards`: the game's, lower upgrade levels first for each card. */
  cards: v.pipe(
    v.array(SkillCardText),
    v.minLength(1, "the list is empty"),
    v.check((cards) => new Set(cards.map((card) => `${card.id} ${card.upgrade}`)).size === cards.length, "a card id appears twice at one upgrade level"),
  ),
});
export type SkillCardTextsFile = v.InferOutput<typeof SkillCardTextsFile>;

/** The checked file, or a thrown error naming the place of the first bad value. */
export function parse(data: unknown): SkillCardTextsFile {
  const result = v.safeParse(SkillCardTextsFile, data);
  if (result.success) return result.output;
  const issue = result.issues[0];
  throw new Error(`skill-card-texts v1: ${v.getDotPath(issue) ?? "(file)"}: ${issue.message}`);
}
