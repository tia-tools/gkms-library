/**
 * Builds the entries of the skill card text file (formats/skill-card-texts.v1.ts): for each card the
 * skill card file lists, in its order, the text, stamina and 重複不可 of its row in the game's table.
 * Pure. Throws, naming the row, on anything the format cannot represent.
 *
 * The game keeps a text as a list of pieces. Besides words and numbers it holds places where a
 * customization would add something, which are empty; an empty piece for the ・ that starts a line;
 * and an empty piece of plain text where a line ends. An empty piece of any other kind is refused:
 * the game would show something there that its text does not say.
 */

import type { SkillCard } from "../../formats/skill-cards.v1.ts";
import type { SkillCardText, TextLine } from "../../formats/skill-card-texts.v1.ts";
import type { RawProduceCard } from "../tables.ts";

const BULLET = "Label_StyleDot";
/** What each empty piece stands for, by its type and target. */
const EMPTY: ReadonlyMap<string, "bullet" | "lineEnd" | "nothing"> = new Map([
  [`ProduceDescriptionType_ProduceDescriptionName ${BULLET}`, "bullet"],
  ["ProduceDescriptionType_PlainText ", "lineEnd"],
  ["ProduceDescriptionType_Exam ", "nothing"],
  ["ProduceDescriptionType_Exam Description_ProduceCardIsInitial", "nothing"],
  ["ProduceDescriptionType_Exam Description_LessonCountAdd_CountSection", "nothing"],
]);

type Piece = { text: string; isBullet: boolean; endsLine: boolean };

function pieceOf(raw: unknown, where: string): Piece {
  if (typeof raw !== "object" || raw === null) throw new Error(`${where}: a piece of its text is not a mapping`);
  const { text, produceDescriptionType: kind, targetId: target }: { text?: unknown; produceDescriptionType?: unknown; targetId?: unknown } = raw;
  if (typeof text !== "string" || typeof kind !== "string" || typeof target !== "string") throw new Error(`${where}: a piece of its text has no text, type or target: ${JSON.stringify({ text, kind, target })}`);
  const plain = text.replaceAll(/<\/?nobr>/g, "");
  // The one mark the game uses. Another, or an escape, would be shown to a reader as it stands.
  if (/[<>\\\p{Cc}\p{Zl}\p{Zp}]/u.test(plain)) throw new Error(`${where}: its text has a mark that is not <nobr>: ${JSON.stringify(text)}`);
  if (text !== "") {
    if (target === BULLET) throw new Error(`${where}: a ・ with a text of its own: ${JSON.stringify(text)}`);
    return { text: plain, isBullet: false, endsLine: false };
  }
  const meaning = EMPTY.get(`${kind} ${target}`);
  if (meaning === undefined) throw new Error(`${where}: an empty piece of its text of an unknown kind: ${kind} ${target}`);
  return { text: "", isBullet: meaning === "bullet", endsLine: meaning === "lineEnd" };
}

/** The lines of a text; the space some lines end in is dropped, and so is a line with nothing in it. */
export function textLines(pieces: readonly unknown[], where: string): TextLine[] {
  const lines: TextLine[] = [{ bullet: false, pieces: [] }];
  for (const piece of pieces.map((raw) => pieceOf(raw, where))) {
    const line = lines.at(-1);
    if (piece.isBullet) {
      if (line !== undefined && (line.bullet || line.pieces.length > 0)) throw new Error(`${where}: a ・ in the middle of a line: ${line.pieces.join("")}`);
      lines.splice(-1, 1, { bullet: true, pieces: [] });
    } else if (piece.text !== "") line?.pieces.push(piece.text);
    else if (piece.endsLine) lines.push({ bullet: false, pieces: [] });
  }
  for (const line of lines) while (line.pieces.at(-1)?.trim() === "") line.pieces.pop();
  const bare = lines.find((line) => line.bullet && line.pieces.length === 0);
  if (bare !== undefined) throw new Error(`${where}: a ・ with nothing after it`);
  return lines.filter((line) => line.pieces.length > 0);
}

export function buildSkillCardTexts(cards: readonly Pick<SkillCard, "id" | "upgrade">[], rows: readonly RawProduceCard[]): SkillCardText[] {
  const byLevel = new Map<string, RawProduceCard>();
  for (const row of rows) {
    const key = `${row.id} level ${row.upgradeCount}`;
    // Unreleased rows are among these, so one of them must not stand in for a released one.
    if (byLevel.has(key)) throw new Error(`ProduceCard ${key} appears twice`);
    byLevel.set(key, row);
  }
  return cards.map(({ id, upgrade }) => {
    const where = `${id} level ${upgrade}`;
    const row = byLevel.get(where);
    if (row === undefined) throw new Error(`${where}: not a ProduceCard row`);
    const lines = textLines(row.produceDescriptions, where);
    if (lines.length === 0) throw new Error(`${where}: no text`);
    if (!Number.isInteger(row.forceStamina) || row.forceStamina < 0) throw new Error(`${where}: costs ${row.forceStamina} stamina directly`);
    // The format leaves this cost to the text, so the text has to say it.
    if (row.forceStamina > 0 && lines[0]?.pieces.join("") !== `体力消費${row.forceStamina}`) throw new Error(`${where}: its text does not start with the ${row.forceStamina} stamina it costs directly`);
    return { id, upgrade, stamina: row.stamina, noDuplicates: row.noDeckDuplication, lines };
  });
}
