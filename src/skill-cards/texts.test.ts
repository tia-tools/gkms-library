import { describe, expect, test } from "bun:test";
import type { RawProduceCard } from "../tables.ts";
import { buildSkillCardTexts, textLines } from "./texts.ts";

const piece = (text: string, produceDescriptionType = "ProduceDescriptionType_PlainText", targetId = "") => ({ text, produceDescriptionType, targetId, isCost: false });
const word = (text: string) => piece(text, "ProduceDescriptionType_ProduceExamEffectType", "Label_X");
const number = (text: string) => piece(text, "ProduceDescriptionType_Exam");
const DOT = piece("", "ProduceDescriptionType_ProduceDescriptionName", "Label_StyleDot");
const END = piece("");
/** Where a customization would add something. */
const PLACE = piece("", "ProduceDescriptionType_Exam", "Description_ProduceCardIsInitial");

/** 国民的アイドル+, as the game's table has it. */
const IDOL = [word("好調"), piece("消費"), number("1"), piece("ターン"), END, PLACE, DOT, word("元気"), piece("+"), PLACE, number("8"), END, DOT, word("スキルカード使用数追加"), piece("<nobr>+"), number("1"), piece("</nobr>"), END, PLACE, piece("<nobr>"), word("重複不可"), piece(" </nobr>"), word("レッスン中1回"), PLACE];

describe("textLines", () => {
  test("cuts a text into its lines and keeps the game's pieces, without <nobr> and the empty places", () => {
    expect(textLines(IDOL, "card")).toEqual([
      { bullet: false, pieces: ["好調", "消費", "1", "ターン"] },
      { bullet: true, pieces: ["元気", "+", "8"] },
      { bullet: true, pieces: ["スキルカード使用数追加", "+", "1"] },
      { bullet: false, pieces: ["重複不可", " ", "レッスン中1回"] },
    ]);
  });

  test("a piece that is only <nobr> ends no line, and a space at a line's end is dropped", () => {
    expect(textLines([DOT, piece("<nobr>"), number("2"), piece("ターン</nobr>後、"), word("引く"), piece(" "), END, END], "card")).toEqual([{ bullet: true, pieces: ["2", "ターン後、", "引く"] }]);
  });

  test("stops on a ・ inside a line or with nothing after it, and on a mark it does not know", () => {
    expect(() => textLines([word("元気"), DOT, word("好調")], "card 1")).toThrow("card 1: a ・ in the middle of a line: 元気");
    expect(() => textLines([DOT, DOT, word("好調")], "card 1")).toThrow("card 1: a ・ in the middle of a line");
    expect(() => textLines([DOT, PLACE, END, DOT, word("好調")], "card 1")).toThrow("card 1: a ・ with nothing after it");
    for (const text of ["<b>元気</b>", "元気\\n", "a\nb", "a\rb", "a\u2028b"]) expect(() => textLines([piece(text)], "card 1")).toThrow("card 1: its text has a mark that is not <nobr>");
  });

  test("stops on a ・ with a text of its own, and on an empty piece of a kind it does not know", () => {
    expect(() => textLines([{ ...DOT, text: "元気" }], "card 1")).toThrow('card 1: a ・ with a text of its own: "元気"');
    for (const unknown of [piece("", "ProduceDescriptionType_Exam", "Label_New"), piece("", "ProduceDescriptionType_New"), piece("", "ProduceDescriptionType_PlainText", "Label_X")]) expect(() => textLines([word("元気"), unknown], "card 1")).toThrow("card 1: an empty piece of its text of an unknown kind");
  });

  test("stops on a piece without its text, type or target", () => {
    for (const broken of [null, "元気", {}, { ...piece("元気"), text: 3 }, { text: "元気", targetId: "" }, { text: "元気", produceDescriptionType: "x" }]) expect(() => textLines([broken], "card 1")).toThrow("card 1: a piece of its text");
  });
});

describe("buildSkillCardTexts", () => {
  const row = (id: string, upgradeCount: number, over: Partial<RawProduceCard> = {}): RawProduceCard => ({
    id,
    upgradeCount,
    name: id,
    assetId: "a",
    isCharacterAsset: false,
    rarity: "",
    planType: "",
    category: "",
    searchTag: "",
    originIdolCardId: "",
    originSupportCardId: "",
    produceCardCustomizeIds: [],
    maxCustomizeCount: 0,
    viewStartTime: "0",
    order: "",
    stamina: 4 - upgradeCount,
    forceStamina: 0,
    noDeckDuplication: false,
    produceDescriptions: [DOT, word("パラメータ"), piece("+"), number("21")],
    ...over,
  });
  const lines = [{ bullet: true, pieces: ["パラメータ", "+", "21"] }];

  test("gives each card asked for, in that order, its own level's stamina, text and 重複不可, and no card not asked for", () => {
    const rows = [row("unreleased", 0), row("b", 0, { noDeckDuplication: true }), row("a", 3), row("a", 2)];
    expect(buildSkillCardTexts([{ id: "a", upgrade: 2 }, { id: "a", upgrade: 3 }, { id: "b", upgrade: 0 }], rows)).toEqual([
      { id: "a", upgrade: 2, stamina: 2, noDuplicates: false, lines },
      { id: "a", upgrade: 3, stamina: 1, noDuplicates: false, lines },
      { id: "b", upgrade: 0, stamina: 4, noDuplicates: true, lines },
    ]);
  });

  test("stops on a card with no row, and on one with no text", () => {
    expect(() => buildSkillCardTexts([{ id: "a", upgrade: 1 }], [row("a", 0)])).toThrow("a level 1: not a ProduceCard row");
    expect(() => buildSkillCardTexts([{ id: "a", upgrade: 0 }], [row("a", 0, { produceDescriptions: [PLACE] })])).toThrow("a level 0: no text");
  });

  test("stops on a level listed twice, as when an unreleased row repeats a released one", () => {
    expect(() => buildSkillCardTexts([{ id: "a", upgrade: 0 }], [row("a", 0), row("a", 0, { viewStartTime: "9", produceDescriptions: [word("未来")] })])).toThrow("ProduceCard a level 0 appears twice");
  });

  test("stops on a direct stamina cost that is no whole number, even one the text repeats", () => {
    for (const forceStamina of [-1, 1.5]) expect(() => buildSkillCardTexts([{ id: "a", upgrade: 0 }], [row("a", 0, { forceStamina, produceDescriptions: [word("体力消費"), number(String(forceStamina))] })])).toThrow(`a level 0: costs ${forceStamina} stamina directly`);
  });

  test("stops when stamina is paid directly and the text does not say so first", () => {
    const direct = (first: unknown[]) => buildSkillCardTexts([{ id: "a", upgrade: 0 }], [row("a", 0, { stamina: 0, forceStamina: 3, produceDescriptions: [...first, DOT, word("元気")] })]);
    expect(direct([word("体力消費"), number("3"), END])[0]?.lines[0]).toEqual({ bullet: false, pieces: ["体力消費", "3"] });
    expect(() => direct([])).toThrow("a level 0: its text does not start with the 3 stamina it costs directly");
    expect(() => direct([word("体力消費"), number("2"), END])).toThrow("does not start with the 3 stamina");
  });
});
