import { describe, expect, test } from "bun:test";
import type { RawGrowEffect, RawProduceCard } from "../tables.ts";
import { buildCustomizedTexts, combinations, type CustomizedTextTables } from "./customized-texts.ts";

type Raw = Record<string, unknown>;
const plain = (text: string, over: Raw = {}): Raw => ({ text, produceDescriptionType: "ProduceDescriptionType_PlainText", examDescriptionType: "ExamDescriptionType_Unknown", targetId: "", ...over });
const place = (name: string, text = "", over: Raw = {}): Raw => plain(text, { produceDescriptionType: "ProduceDescriptionType_Exam", examDescriptionType: `ExamDescriptionType_Customize${name}`, ...over });
const DOT: Raw = plain("", { produceDescriptionType: "ProduceDescriptionType_ProduceDescriptionName", targetId: "Label_StyleDot" });
const END = plain("");
const of = (effect: string, pieces: readonly Raw[]): Raw[] => pieces.map((piece) => ({ ...piece, originProduceExamEffectId: effect }));
const on = (trigger: string, pieces: readonly Raw[]): Raw[] => pieces.map((piece) => ({ ...piece, originProduceExamTriggerId: trigger }));
const growing = (id: string, text: string): Raw[] => [DOT, plain(text)].map((piece) => ({ ...piece, originProduceCardStatusEnchantId: id }));
/** 元気+4 and the like, as an effect's words, without its ・. */
const gain = (effect: string, word: string, value: number): Raw[] => of(effect, [plain(word), plain("<nobr>+"), place("EffectValue1", String(value)), plain("</nobr>")]);
const line = (effect: string, pieces: readonly Raw[]): Raw[] => [...of(effect, [DOT]), ...pieces, ...of(effect, [END])];
const LOST = plain("レッスン中1回", { produceCardMovePositionType: "ProduceCardMovePositionType_Lost" });
const TAIL = [place("EffectAdd"), LOST, place("PlayMovePositionLost")];

const card = (pieces: readonly Raw[], over: Partial<RawProduceCard> = {}): RawProduceCard => ({
  id: "card", upgradeCount: 1, name: "カード+", assetId: "a", isCharacterAsset: false, rarity: "", planType: "", category: "", searchTag: "", originIdolCardId: "", originSupportCardId: "",
  produceCardCustomizeIds: [], maxCustomizeCount: 1, viewStartTime: "0", order: "", stamina: 4, forceStamina: 0, noDeckDuplication: false, produceDescriptions: [...pieces], ...over,
});
const grow = (kind: string, over: Partial<RawGrowEffect> = {}): RawGrowEffect => ({
  id: kind, effectType: `ProduceCardGrowEffectType_${kind}`, value: 0, playProduceExamTriggerId: "", playEffectProduceExamTriggerId: "", targetPlayEffectProduceExamTriggerIds: [],
  playProduceExamEffectId: "", targetPlayProduceExamEffectIds: [], produceCardStatusEnchantId: "", playMovePositionType: "ProduceCardMovePositionType_Unknown", ...over,
});

const effect = (id: string, kind: string, words: readonly Raw[] = []) => ({ id, effectType: `ProduceExamEffectType_${kind}`, customizeProduceDescriptions: [...of(id, [DOT]), ...words] });
const TABLES: Omit<CustomizedTextTables, "cards" | "customizes" | "growEffects"> = {
  examEffects: [
    effect("lesson", "ExamLesson"),
    effect("lesson-if", "ExamLesson"),
    effect("block", "ExamBlock", gain("block", "元気", 4)),
    effect("turns", "ExamParameterBuff"),
    effect("percent", "ExamLessonDependBlock"),
    effect("lasting", "ExamStatusEnchant", of("lasting", [plain("以降、元気"), plain("+"), place("EffectValue1", "1")])),
    { ...effect("headless", "ExamBlock"), customizeProduceDescriptions: [plain("元気")] },
  ],
  examTriggers: [
    { id: "over-8", playProduceDescriptions: on("over-8", [plain("8以上の場合、使用可")]), playEffectProduceDescriptions: on("over-8", [plain("8以上の場合、")]) },
    { id: "over-4", playProduceDescriptions: on("over-4", [plain("4以上の場合、使用可")]), playEffectProduceDescriptions: on("over-4", [plain("4以上の場合、")]) },
  ],
  statusEnchants: [{ id: "growth", produceDescriptions: growing("growth", "成長：+3") }],
  labels: [
    { id: "Description_LessonCountAdd_CountSection", produceDescriptions: [plain("（"), place("EffectCount"), plain("回）")] },
    { id: "Description_ProduceCardIsInitial", produceDescriptions: [plain("開始時手札に入る")] },
  ],
};

/** The card's texts with one kind per entry of `kinds`, each a list of steps of grow effects. */
function build(row: RawProduceCard, ...kinds: RawGrowEffect[][][]) {
  const growEffects = kinds.flat(2).map((g, i) => ({ ...g, id: `grow-${i}` }));
  let next = 0;
  const customizes = kinds.flatMap((steps, k) => steps.map((grows, s) => ({ id: `kind-${k}`, customizeCount: s + 1, description: "", overwriteProduceCardGrowEffectType: "", produceCardGrowEffectIds: grows.map(() => `grow-${next++}`) })));
  const listed = { id: row.id, upgrade: row.upgradeCount, customization: { kinds: kinds.map((steps, k) => ({ id: `kind-${k}`, steps: steps.map((_, s) => ({ step: s + 1 })) })) } };
  return buildCustomizedTexts([listed], { ...TABLES, cards: [row], customizes, growEffects })[0]?.texts ?? [];
}
const shown = (text: { stamina: number; lines: { bullet: boolean; pieces: string[] }[] } | undefined): string => (text === undefined ? "(none)" : [text.stamina, ...text.lines.map(({ bullet, pieces }) => `${bullet ? "・" : ""}${pieces.join("")}`)].join(" / "));
const one = (row: RawProduceCard, ...grows: RawGrowEffect[]): string => shown(build(row, [grows])[0]);

const COUNT = place("LessonCountAdd", "", { targetId: "Description_LessonCountAdd_CountSection" });
const LESSON = line("lesson", [...gain("lesson", "パラメータ", 9), ...of("lesson", [COUNT])]);
const BLOCK = line("block", gain("block", "元気", 2));

describe("a number", () => {
  test("is raised on every effect of its kind, under a condition too, and on no other", () => {
    const ifEight = line("lesson-if", [...on("over-8", [plain("8以上の場合、")]), ...gain("lesson-if", "パラメータ", 15)]);
    expect(one(card([...LESSON, ...ifEight, ...BLOCK, ...TAIL]), grow("LessonAdd", { value: 6 }))).toBe("4 / ・パラメータ+15 / ・8以上の場合、パラメータ+21 / ・元気+2 / レッスン中1回");
  });

  test("is left alone inside a lasting effect", () => {
    const lasting = line("lasting", of("lasting", [plain("以降、元気+"), place("EffectValue1", "1")]));
    expect(one(card([...BLOCK, ...lasting, ...TAIL]), grow("BlockAdd", { value: 4 }))).toBe("4 / ・元気+6 / ・以降、元気+1 / レッスン中1回");
    expect(() => one(card([...lasting, ...TAIL]), grow("BlockAdd", { value: 4 }))).toThrow("card level 1 with 1: grow-0 finds no effect to change");
  });

  test("can be turns, and a percentage, whose values are tenths of a percent", () => {
    const row = card([...line("turns", of("turns", [plain("好調"), place("Turn", "3"), plain("ターン")])), ...line("percent", of("percent", [plain("元気の"), place("EffectValuePercent1", "80"), plain("%分")])), ...TAIL]);
    expect(one(row, grow("ParameterBuffTurnAdd", { value: 2 }))).toBe("4 / ・好調5ターン / ・元気の80%分 / レッスン中1回");
    expect(one(row, grow("LessonDependBlockAdd", { value: 200 }))).toBe("4 / ・好調3ターン / ・元気の100%分 / レッスン中1回");
  });

  test("is what the step says, not the steps before it as well", () => {
    expect(build(card([...LESSON, ...TAIL]), [[grow("LessonAdd", { value: 3 })], [grow("LessonAdd", { value: 11 })]]).map(shown)).toEqual(["4 / ・パラメータ+12 / レッスン中1回", "4 / ・パラメータ+20 / レッスン中1回"]);
  });

  test("stops when one of the effects it raises has no such number, or two", () => {
    const bare = line("lesson-if", of("lesson-if", [plain("パラメータ+15")]));
    expect(() => one(card([...LESSON, ...bare, ...TAIL]), grow("LessonAdd", { value: 6 }))).toThrow("card level 1 with 1: grow-0 does not find one EffectValue1 in each line it changes");
    expect(() => one(card([...LESSON, ...bare, ...TAIL]), grow("LessonCountAdd", { value: 1 }))).toThrow("does not find one LessonCountAdd in each line it changes");
    const twice = line("lesson", [...gain("lesson", "パラメータ", 9), ...gain("lesson", "と", 3)]);
    expect(() => one(card([...twice, ...TAIL]), grow("LessonAdd", { value: 6 }))).toThrow("does not find one EffectValue1");
    expect(() => one(card([...twice, ...bare, ...TAIL]), grow("LessonAdd", { value: 6 }))).toThrow("does not find one EffectValue1");
    // A line is the effect's if its ・ or its words say so.
    const wordless = line("lesson-if", [plain("パラメータ+15")]);
    for (const kind of ["LessonAdd", "LessonCountAdd"]) expect(() => one(card([...LESSON, ...wordless, ...TAIL]), grow(kind, { value: 1 }))).toThrow("in each line it changes");
    const unmarked = (words: Raw[]) => card([...LESSON, DOT, ...words, END, ...TAIL]);
    expect(one(unmarked(gain("lesson-if", "パラメータ", 15)), grow("LessonAdd", { value: 6 }))).toBe("4 / ・パラメータ+15 / ・パラメータ+21 / レッスン中1回");
    expect(() => one(unmarked(of("lesson-if", [plain("パラメータ+15")])), grow("LessonAdd", { value: 6 }))).toThrow("does not find one EffectValue1");
  });

  test("changes by a whole number above 0 as it is shown, whatever is changed", () => {
    const bad = "changes a number by";
    for (const value of [0, -20, 1.5]) for (const kind of ["LessonAdd", "LessonCountAdd", "CostReduce", "CostLessonBuffReduce"]) expect(() => one(card([...LESSON, ...TAIL]), grow(kind, { value }))).toThrow(`grow-0 ${bad} ${value}`);
    expect(() => one(card([...LESSON, ...TAIL]), grow("LessonDependBlockAdd", { value: 205 }))).toThrow(`${bad} 205`);
  });

  test("stops on a kind that is not known, and on a number that is not one", () => {
    expect(() => one(card(LESSON), grow("Surprise"))).toThrow("is of a kind that is not known: Surprise");
    expect(() => one(card(line("block", of("block", [place("EffectValue1", "多め")]))), grow("BlockAdd", { value: 1 }))).toThrow('changes "多め", which is not a number');
  });
});

describe("the count of パラメータ", () => {
  test("fills its place on the card's own effects only", () => {
    const lasting = line("lasting", of("lasting", [plain("以降、パラメータ+5"), COUNT]));
    expect(one(card([...LESSON, ...lasting, ...TAIL]), grow("LessonCountAdd", { value: 1 }))).toBe("4 / ・パラメータ+9（2回） / ・以降、パラメータ+5 / レッスン中1回");
    expect(() => one(card([...lasting, ...TAIL]), grow("LessonCountAdd", { value: 1 }))).toThrow("finds no effect to change");
  });
});

describe("an effect", () => {
  const add = grow("EffectAdd", { playProduceExamEffectId: "block" });

  test("is added after the others, and before the card's 成長", () => {
    expect(one(card([...LESSON, ...TAIL]), add)).toBe("4 / ・パラメータ+9 / ・元気+4 / レッスン中1回");
    expect(one(card([...LESSON, ...TAIL]), grow("CardStatusEnchantChange", { produceCardStatusEnchantId: "growth" }), add)).toBe("4 / ・パラメータ+9 / ・元気+4 / ・成長：+3 / レッスン中1回");
  });

  test("added by the card's first kind comes before one added by its second", () => {
    const lasting = { ...add, playProduceExamEffectId: "lasting" };
    expect(shown(build(card([...LESSON, ...TAIL]), [[add]], [[lasting]]).at(-1))).toBe("4 / ・パラメータ+9 / ・元気+4 / ・以降、元気+1 / レッスン中1回");
  });

  test("that was added is raised with the others, whichever kind comes first", () => {
    const raise = grow("BlockAdd", { value: 10 });
    for (const kinds of [[[[add]], [[raise]]], [[[raise]], [[add]]]]) expect(shown(build(card([...BLOCK, ...TAIL]), ...kinds).at(-1))).toBe("4 / ・元気+12 / ・元気+14 / レッスン中1回");
  });

  test("is put in place of another, under the same condition", () => {
    const row = card([...line("lesson-if", [...on("over-8", [plain("8以上の場合、")]), ...gain("lesson-if", "パラメータ", 15)]), ...TAIL]);
    const change = grow("EffectChange", { playProduceExamEffectId: "lasting", targetPlayProduceExamEffectIds: ["lesson-if"] });
    expect(one(row, change)).toBe("4 / ・8以上の場合、以降、元気+1 / レッスン中1回");
    expect(one(row, change, grow("PlayEffectTriggerChange", { targetPlayEffectProduceExamTriggerIds: ["over-8"] }))).toBe("4 / ・以降、元気+1 / レッスン中1回");
  });

  test("put in place of another is raised as the kind it now is", () => {
    const change = grow("EffectChange", { playProduceExamEffectId: "block", targetPlayProduceExamEffectIds: ["lesson"] });
    expect(one(card([...LESSON, ...TAIL]), grow("BlockAdd", { value: 10 }), change)).toBe("4 / ・元気+14 / レッスン中1回");
    expect(() => one(card([...LESSON, ...TAIL]), grow("LessonAdd", { value: 10 }), change)).toThrow("finds no effect to change");
  });

  test("stops when the line to change is not there once, and when the new one is no line", () => {
    const change = grow("EffectChange", { playProduceExamEffectId: "block", targetPlayProduceExamEffectIds: ["lesson"] });
    expect(() => one(card([...BLOCK, ...TAIL]), change)).toThrow("grow-0 does not change one line");
    expect(() => one(card([...LESSON, ...LESSON, ...TAIL]), change)).toThrow("grow-0 does not change one line");
    expect(() => one(card([...LESSON, ...TAIL]), { ...add, playProduceExamEffectId: "headless" })).toThrow("headless is not a line with a ・");
    expect(() => one(card([...LESSON, ...TAIL]), { ...add, playProduceExamEffectId: "gone" })).toThrow("card level 1 with 1: gone is not in ProduceExamEffect");
    expect(() => one(card(LESSON), add)).toThrow("does not have the one place EffectAdd");
  });
});

describe("words the tables lack", () => {
  const broken = (over: Partial<typeof TABLES>, g: RawGrowEffect) => () => {
    const kinds = [{ id: "kind", steps: [{ step: 1 }] }];
    const customizes = [{ id: "kind", customizeCount: 1, description: "", overwriteProduceCardGrowEffectType: "", produceCardGrowEffectIds: [g.id] }];
    const initial = place("InitialAdd", "", { targetId: "Description_ProduceCardIsInitial" });
    return buildCustomizedTexts([{ id: "card", upgrade: 1, customization: { kinds } }], { ...TABLES, ...over, cards: [card([initial, ...on("over-8", [plain("8以上の場合、使用可"), END]), ...LESSON, ...TAIL])], customizes, growEffects: [g] });
  };

  test("stop the run, so that a change is never lost", () => {
    for (const none of [[], [plain("<nobr></nobr>")]]) expect(broken({ labels: [{ id: "Description_ProduceCardIsInitial", produceDescriptions: none }] }, grow("InitialAdd"))).toThrow("card level 1 with 1: Description_ProduceCardIsInitial has no words");
    expect(broken({ statusEnchants: [{ id: "growth", produceDescriptions: [DOT] }] }, grow("CardStatusEnchantChange", { produceCardStatusEnchantId: "growth" }))).toThrow("growth has no words");
    expect(broken({ examEffects: [...TABLES.examEffects, effect("silent", "ExamBlock")] }, grow("EffectAdd", { playProduceExamEffectId: "silent" }))).toThrow("silent has no words");
    expect(broken({ examTriggers: [...TABLES.examTriggers, { id: "silent", playProduceDescriptions: [], playEffectProduceDescriptions: [] }] }, grow("PlayTriggerChange", { targetPlayEffectProduceExamTriggerIds: ["over-8"], playProduceExamTriggerId: "silent" }))).toThrow("silent has no words");
    expect(broken({ labels: [{ id: "Description_LessonCountAdd_CountSection", produceDescriptions: [plain("（回）")] }] }, grow("LessonCountAdd", { value: 1 }))).toThrow("does not have one place for the count");
  });

  test("and so does a row that is there twice", () => {
    expect(broken({ labels: [...TABLES.labels, ...TABLES.labels.slice(0, 1)] }, grow("InitialAdd"))).toThrow("ProduceDescriptionLabel: Description_LessonCountAdd_CountSection appears twice");
  });
});

describe("a condition", () => {
  const play = on("over-8", [plain("8以上の場合、使用可"), END, END]);

  test("is swapped for the new one's words, for playing the card or for one effect", () => {
    const over = { targetPlayEffectProduceExamTriggerIds: ["over-8"] };
    expect(one(card([...play, ...LESSON, ...TAIL]), grow("PlayTriggerChange", { ...over, playProduceExamTriggerId: "over-4" }))).toBe("4 / 4以上の場合、使用可 / ・パラメータ+9 / レッスン中1回");
    const row = card([...line("block", [...on("over-8", [plain("8以上の場合、")]), ...gain("block", "元気", 2)]), ...TAIL]);
    expect(one(row, grow("PlayEffectTriggerChange", { ...over, playEffectProduceExamTriggerId: "over-4" }))).toBe("4 / ・4以上の場合、元気+2 / レッスン中1回");
  });

  test("stops when the card says it in other words, or for something else", () => {
    expect(() => one(card([...play, ...TAIL]), grow("PlayEffectTriggerChange", { targetPlayEffectProduceExamTriggerIds: ["over-8"] }))).toThrow("does not say the condition over-8 once");
  });
});

describe("the rest", () => {
  test("a card's 成長 takes the place of the one it has", () => {
    expect(one(card([...LESSON, place("EffectAdd"), ...growing("old", "成長：+15"), END, LOST]), grow("CardStatusEnchantChange", { produceCardStatusEnchantId: "growth" }))).toBe("4 / ・パラメータ+9 / ・成長：+3 / レッスン中1回");
  });

  test("a card with two 成長 stops the run: which one is replaced is not said", () => {
    const change = grow("CardStatusEnchantChange", { produceCardStatusEnchantId: "growth" });
    expect(() => one(card([...LESSON, place("EffectAdd"), ...growing("old", "成長：+15"), ...growing("other", "成長：+1"), END, LOST]), change)).toThrow("grow-0 finds more than one 成長");
  });

  test("開始時手札に入る is a line of its own, and レッスン中1回 is taken away", () => {
    const initial = place("InitialAdd", "", { targetId: "Description_ProduceCardIsInitial" });
    expect(one(card([initial, ...LESSON, ...TAIL]), grow("InitialAdd"))).toBe("4 / 開始時手札に入る / ・パラメータ+9 / レッスン中1回");
    const lift = grow("PlayMovePositionTypeChange", { playMovePositionType: "ProduceCardMovePositionType_Grave" });
    expect(one(card([...LESSON, plain("重複不可"), plain(" "), LOST]), lift)).toBe("4 / ・パラメータ+9 / 重複不可");
    expect(() => one(card(LESSON), lift)).toThrow("finds no レッスン中1回 to take away");
    expect(() => one(card([...LESSON, ...TAIL]), { ...lift, playMovePositionType: "ProduceCardMovePositionType_Hold" })).toThrow("moves the card to ProduceCardMovePositionType_Hold");
  });

  test("a cost is lowered, the stamina not below 0, and a cost in the text that comes to nothing is not said", () => {
    const cost = [plain("集中消費", { isCost: true }), place("CostValue", "2", { isCost: true }), plain("", { isCost: true })];
    const row = card([...cost, ...LESSON, ...TAIL], { stamina: 3 });
    expect(one(row, grow("CostReduce", { value: 2 }))).toStartWith("1 / 集中消費2 / ");
    expect(one(row, grow("CostReduce", { value: 5 }))).toStartWith("0 / 集中消費2 / ");
    expect(one(row, grow("CostLessonBuffReduce", { value: 1 }))).toStartWith("3 / 集中消費1 / ");
    expect(one(row, grow("CostLessonBuffReduce", { value: 2 }))).toBe("3 / ・パラメータ+9 / レッスン中1回");
    expect(() => one(card([...LESSON, ...TAIL]), grow("CostLessonBuffReduce", { value: 1 }))).toThrow("does not find its one cost");
    // A cost of something else, and one whose number is not marked as a cost.
    expect(() => one(row, grow("CostReviewReduce", { value: 1 }))).toThrow('does not find its one cost in "集中消費2"');
    expect(() => one(card([plain("集中消費", { isCost: true }), place("CostValue", "2"), END, ...LESSON, ...TAIL]), grow("CostLessonBuffReduce", { value: 2 }))).toThrow("does not find its one cost");
    const turns = [plain("好調消費", { isCost: true }), place("CostValue", "2", { isCost: true }), plain("ターン", { isCost: true }), plain("", { isCost: true })];
    expect(one(card([...turns, ...LESSON, ...TAIL]), grow("CostParameterBuffReduce", { value: 1 }))).toStartWith("4 / 好調消費1ターン / ");
    const unmarked = turns.map((piece) => (piece["text"] === "ターン" ? plain("ターン") : piece));
    expect(() => one(card([...unmarked, ...LESSON, ...TAIL]), grow("CostParameterBuffReduce", { value: 2 }))).toThrow("does not find its one cost");
  });
});

describe("buildCustomizedTexts", () => {
  test("gives every combination of steps but none of any, the last kind's steps first", () => {
    expect(combinations([2, 1])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]);
    const texts = build(card([...LESSON, ...BLOCK, ...TAIL]), [[grow("LessonAdd", { value: 1 })], [grow("LessonAdd", { value: 5 })]], [[grow("BlockAdd", { value: 4 })]]);
    expect(texts.map((text) => `${text.steps.join("/")} ${shown(text)}`)).toEqual([
      "0/1 4 / ・パラメータ+9 / ・元気+6 / レッスン中1回",
      "1/0 4 / ・パラメータ+10 / ・元気+2 / レッスン中1回",
      "1/1 4 / ・パラメータ+10 / ・元気+6 / レッスン中1回",
      "2/0 4 / ・パラメータ+14 / ・元気+2 / レッスン中1回",
      "2/1 4 / ・パラメータ+14 / ・元気+6 / レッスン中1回",
    ]);
  });

  test("leaves out a card without kinds, and stops on a missing row or step", () => {
    const tables = { ...TABLES, cards: [card(LESSON)], customizes: [], growEffects: [] };
    expect(buildCustomizedTexts([{ id: "card", upgrade: 1, customization: { kinds: [] } }], tables)).toEqual([]);
    const kinds = [{ id: "kind", steps: [{ step: 1 }] }];
    expect(() => buildCustomizedTexts([{ id: "card", upgrade: 2, customization: { kinds } }], tables)).toThrow("card level 2: not a ProduceCard row");
    expect(() => buildCustomizedTexts([{ id: "card", upgrade: 1, customization: { kinds } }], tables)).toThrow("card level 1 with 1: kind step 1 does nothing");
    expect(() => buildCustomizedTexts([{ id: "card", upgrade: 1, customization: { kinds } }], { ...tables, customizes: [{ id: "kind", customizeCount: 1, description: "", overwriteProduceCardGrowEffectType: "", produceCardGrowEffectIds: ["gone"] }] })).toThrow("card level 1 with 1: gone is not in ProduceCardGrowEffect");
  });

  test("stops on a step that does nothing, on steps that are not 1, 2, …, and on a step or grow effect there twice", () => {
    const row = { id: "kind", customizeCount: 1, description: "", overwriteProduceCardGrowEffectType: "", produceCardGrowEffectIds: ["CostReduce"] };
    const tables = { ...TABLES, cards: [card(LESSON)], customizes: [row], growEffects: [grow("CostReduce", { value: 1 })] };
    const listed = (...steps: number[]) => [{ id: "card", upgrade: 1, customization: { kinds: [{ id: "kind", steps: steps.map((step) => ({ step })) }] } }];
    expect(buildCustomizedTexts(listed(1), tables)[0]?.texts).toHaveLength(1);
    expect(() => buildCustomizedTexts(listed(1), { ...tables, customizes: [{ ...row, produceCardGrowEffectIds: [] }] })).toThrow("card level 1 with 1: kind step 1 does nothing");
    for (const bad of [[], [0, 1], [1, 3], [1, 1]]) expect(() => buildCustomizedTexts(listed(...bad), tables)).toThrow("card level 1: the steps of kind are");
    expect(() => buildCustomizedTexts(listed(1), { ...tables, customizes: [row, row] })).toThrow("ProduceCardCustomize: kind step 1 appears twice");
    expect(() => buildCustomizedTexts(listed(1), { ...tables, growEffects: [...tables.growEffects, ...tables.growEffects] })).toThrow("ProduceCardGrowEffect: CostReduce appears twice");
  });
});
