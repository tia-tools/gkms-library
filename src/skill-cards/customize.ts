/**
 * Writes a customization into a skill card's text, as the game does. Pure.
 *
 * The game keeps a text as a list of pieces, each tagged with the effect, the condition (a trigger)
 * or the 成長 (a status enchant) it comes from. A customization is one or two grow effects, and each
 * kind of grow effect does one thing to those pieces: it raises a number of the card's own effects,
 * swaps the words of an effect or a condition for another's, or fills one of the empty places the
 * game leaves for it. All words are the tables' own. Anything that does not fit throws, naming the card.
 *
 * A number is raised on every effect of its kind that happens at once, on one another customization
 * added too, and never inside a lasting or delayed effect, which is an effect of another kind.
 */

import type { RawDescribed, RawExamEffect, RawExamTrigger, RawGrowEffect, SkillCardTables } from "../tables.ts";

/** A piece as the tables have it; `texts.ts` checks the text, type and target of what comes out. */
export type Piece = Readonly<Record<string, unknown>>;
/** A card on its way: its pieces and the stamina it costs. */
export type Customized = { pieces: Piece[]; stamina: number };

const END: Piece = { text: "", produceDescriptionType: "ProduceDescriptionType_PlainText", targetId: "" };
const kindOf = (grow: RawGrowEffect): string => grow.effectType.replace("ProduceCardGrowEffectType_", "");
const isDot = (piece: Piece): boolean => piece["targetId"] === "Label_StyleDot";
const isEnd = (piece: Piece): boolean => piece["text"] === "" && piece["produceDescriptionType"] === END["produceDescriptionType"];
const place = (name: string) => (piece: Piece): boolean => piece["examDescriptionType"] === `ExamDescriptionType_Customize${name}`;
const textOf = (pieces: readonly Piece[]): string => pieces.map((piece) => String(piece["text"])).join("");

/** The effects that say パラメータ+N. */
const PLAIN_PARAMETER = ["ExamLesson", "ExamMultipleLessonBuffLesson", "ExamLessonAddMultipleParameterBuff", "ExamLessonFullPowerPoint"];
/** The grow effects that raise a number: whose effects, which number, and how much of the value one shown unit is. */
const NUMBERS: ReadonlyMap<string, { effects: readonly string[]; number: string; unit: number }> = new Map([
  ["LessonAdd", { effects: PLAIN_PARAMETER, number: "EffectValue1", unit: 1 }],
  ["BlockAdd", { effects: ["ExamBlock", "ExamBlockAddMultipleAggressive"], number: "EffectValue1", unit: 1 }],
  ["ReviewAdd", { effects: ["ExamReview"], number: "EffectValue1", unit: 1 }],
  ["AggressiveAdd", { effects: ["ExamCardPlayAggressive"], number: "EffectValue1", unit: 1 }],
  ["LessonBuffAdd", { effects: ["ExamLessonBuff"], number: "EffectValue1", unit: 1 }],
  ["FullPowerPointAdd", { effects: ["ExamFullPowerPoint"], number: "EffectValue1", unit: 1 }],
  ["ParameterBuffTurnAdd", { effects: ["ExamParameterBuff"], number: "Turn", unit: 1 }],
  ["ParameterBuffMultiplePerTurnAdd", { effects: ["ExamParameterBuffMultiplePerTurn"], number: "Turn", unit: 1 }],
  ["StaminaConsumptionDownTurnAdd", { effects: ["ExamStaminaConsumptionDown"], number: "Turn", unit: 1 }],
  ["LessonDependBlockAdd", { effects: ["ExamLessonDependBlock"], number: "EffectValuePercent1", unit: 10 }],
  ["LessonDependExamReviewAdd", { effects: ["ExamLessonDependExamReview"], number: "EffectValuePercent1", unit: 10 }],
  ["LessonDependExamCardPlayAggressiveAdd", { effects: ["ExamLessonDependExamCardPlayAggressive"], number: "EffectValuePercent1", unit: 10 }],
]);
/** The effects that raise パラメータ at once, which パラメータ上昇回数+ makes happen again. */
const PARAMETER_EFFECTS = [...PLAIN_PARAMETER, "ExamLessonDependBlock", "ExamLessonDependExamReview", "ExamLessonDependExamCardPlayAggressive"];

/** A text of the tables as pieces that can be read. */
export function piecesOf(raw: readonly unknown[], where: string): Piece[] {
  return raw.map((piece) => {
    if (typeof piece !== "object" || piece === null || Array.isArray(piece)) throw new Error(`${where}: a piece of its text is not a mapping`);
    return { ...piece };
  });
}

export type CustomizeTables = Pick<SkillCardTables, "examEffects" | "examTriggers" | "statusEnchants" | "labels">;

/** What a piece says as a number, with `by` added; throws when it is not one. */
function raised(piece: Piece, by: number, where: string): Piece {
  const text = piece["text"];
  if (typeof text !== "string" || !/^\d+$/.test(text)) throw new Error(`${where}: a customization changes ${JSON.stringify(text)}, which is not a number`);
  return { ...piece, text: String(Number(text) + by) };
}

/** Puts `words` where the first piece `isOld` finds is, and drops the others; throws when there is none. */
function swap(pieces: readonly Piece[], isOld: (piece: Piece) => boolean, words: readonly Piece[], missing: string): Piece[] {
  const first = pieces.findIndex(isOld);
  if (first === -1) throw new Error(missing);
  return [...pieces.slice(0, first), ...words, ...pieces.slice(first).filter((piece) => !isOld(piece))];
}

/** Puts `words` beside the one place of that name. */
function fill(pieces: readonly Piece[], name: string, words: readonly Piece[], where: string, side: "before" | "after" = "before"): Piece[] {
  const at = pieces.findIndex(place(name));
  if (at === -1 || pieces.findLastIndex(place(name)) !== at) throw new Error(`${where}: its text does not have the one place ${name}`);
  const cut = side === "before" ? at : at + 1;
  return [...pieces.slice(0, cut), ...words, ...pieces.slice(cut)];
}

/** Finds a row of each table by its id, or throws. */
type Lookup = {
  effect: (id: string) => RawExamEffect;
  trigger: (id: string) => RawExamTrigger;
  growth: (id: string) => RawDescribed;
  label: (id: string) => RawDescribed;
};
/** One grow effect to write into `pieces`; `where` names the card in an error. */
type Change = { pieces: readonly Piece[]; grow: RawGrowEffect; find: Lookup; where: string };

function byId<Row extends { id: string }>(rows: readonly Row[], table: string): (id: string) => Row {
  const map = new Map(rows.map((row) => [row.id, row]));
  return (id) => {
    const row = map.get(id);
    if (row === undefined) throw new Error(`${id || "(no id)"} is not in ${table}`);
    return row;
  };
}

const isOf = (effects: readonly string[], find: Lookup) => (piece: Piece): boolean => {
  const id = piece["originProduceExamEffectId"];
  return typeof id === "string" && id !== "" && effects.includes(find.effect(id).effectType.replace("ProduceExamEffectType_", ""));
};

/** The line the new effect is, with its ・ first. */
function newLine({ grow, find, where }: Change): Piece[] {
  const line = piecesOf(find.effect(grow.playProduceExamEffectId).customizeProduceDescriptions, where);
  if (line[0] === undefined || !isDot(line[0]) || line.length < 2) throw new Error(`${where}: the customized text of ${grow.playProduceExamEffectId} is not a line with a ・`);
  return line;
}

const addEffect = (change: Change): Piece[] => fill(change.pieces, "EffectAdd", [...newLine(change), END], change.where);

function changeEffect(change: Change): Piece[] {
  const { pieces, grow, where } = change;
  const [target, ...others] = grow.targetPlayProduceExamEffectIds;
  const isTarget = (piece: Piece): boolean => piece["originProduceExamEffectId"] === target;
  if (target === undefined || others.length > 0 || pieces.filter((piece) => isTarget(piece) && isDot(piece)).length !== 1) throw new Error(`${where}: ${grow.id} does not change one line`);
  // The line keeps its ・ and its condition, which are before the words, and its end.
  return swap(pieces, (piece) => isTarget(piece) && !isDot(piece) && !isEnd(piece), newLine(change).slice(1), `${where}: ${target} has no words to change`);
}

/** Swaps a condition's words: for playing the card, or for one effect, which can also lose it. */
function changeCondition({ pieces, grow, find, where }: Change, wordsOf: (trigger: RawExamTrigger) => readonly unknown[], newId: string): Piece[] {
  const [target, ...others] = grow.targetPlayEffectProduceExamTriggerIds;
  if (target === undefined || others.length > 0) throw new Error(`${where}: ${grow.id} does not change one condition`);
  const isOld = (piece: Piece): boolean => piece["originProduceExamTriggerId"] === target && !isEnd(piece);
  // The card has to say what the table says, or it is another use of the condition.
  if (textOf(pieces.filter(isOld)) !== textOf(piecesOf(wordsOf(find.trigger(target)), where))) throw new Error(`${where}: its text does not say the condition ${target} once`);
  return swap(pieces, isOld, newId === "" ? [] : piecesOf(wordsOf(find.trigger(newId)), where), `${where}: ${target} says nothing`);
}

/** Puts the card's 成長 in place of the one it has, or after its effects. */
function changeGrowth({ pieces, grow, find, where }: Change): Piece[] {
  const words = [...piecesOf(find.growth(grow.produceCardStatusEnchantId).produceDescriptions, where), END];
  const isGrowth = (piece: Piece): boolean => typeof piece["originProduceCardStatusEnchantId"] === "string" && piece["originProduceCardStatusEnchantId"] !== "";
  return pieces.some(isGrowth) ? swap(pieces, isGrowth, words, where) : fill(pieces, "EffectAdd", words, where, "after");
}

const addInitial = ({ pieces, find, where }: Change): Piece[] => fill(pieces, "InitialAdd", [...piecesOf(find.label("Description_ProduceCardIsInitial").produceDescriptions, where), END], where);

function liftLimit({ pieces, grow, where }: Change): Piece[] {
  if (grow.playMovePositionType !== "ProduceCardMovePositionType_Grave") throw new Error(`${where}: ${grow.id} moves the card to ${grow.playMovePositionType}`);
  return swap(pieces, (piece) => piece["produceCardMovePositionType"] === "ProduceCardMovePositionType_Lost", [], `${where}: ${grow.id} finds no レッスン中1回 to take away`);
}

function addCount({ pieces, grow, find, where }: Change): Piece[] {
  const isOfParameter = isOf(PARAMETER_EFFECTS, find);
  const isHere = (piece: Piece): boolean => place("LessonCountAdd")(piece) && isOfParameter(piece);
  if (!pieces.some(isHere)) throw new Error(`${where}: ${grow.id} finds no place for the count`);
  const section = piecesOf(find.label("Description_LessonCountAdd_CountSection").produceDescriptions, where).map((piece) => (place("EffectCount")(piece) ? { ...piece, text: String(1 + grow.value) } : piece));
  return pieces.flatMap((piece) => (isHere(piece) ? section : [piece]));
}

/** Lowers a cost that is in the text; one that comes to nothing is not said. */
function lowerCost({ pieces, grow, where }: Change): Piece[] {
  const [cost, ...others] = pieces.filter(place("CostValue"));
  if (cost === undefined || others.length > 0) throw new Error(`${where}: ${grow.id} does not find one cost`);
  const less = raised(cost, -grow.value, where);
  return Number(less["text"]) > 0 ? pieces.map((piece) => (piece === cost ? less : piece)) : pieces.filter((piece) => piece["isCost"] !== true);
}

function raiseNumber({ pieces, grow, find, where }: Change): Piece[] {
  const rule = NUMBERS.get(kindOf(grow));
  if (rule === undefined) throw new Error(`${where}: ${grow.id} is of a kind that is not known: ${kindOf(grow)}`);
  const isOfKind = isOf(rule.effects, find);
  const isHere = (piece: Piece): boolean => place(rule.number)(piece) && isOfKind(piece);
  if (!pieces.some(isHere)) throw new Error(`${where}: ${grow.id} finds no number to raise`);
  return pieces.map((piece) => (isHere(piece) ? raised(piece, grow.value / rule.unit, where) : piece));
}

/** What each kind of grow effect does; the ones that raise a number are in NUMBERS. */
const CHANGES: ReadonlyMap<string, (change: Change) => Piece[]> = new Map([
  ["EffectAdd", addEffect],
  ["EffectChange", changeEffect],
  ["PlayTriggerChange", (change: Change) => changeCondition(change, (trigger) => trigger.playProduceDescriptions, change.grow.playProduceExamTriggerId)],
  ["PlayEffectTriggerChange", (change: Change) => changeCondition(change, (trigger) => trigger.playEffectProduceDescriptions, change.grow.playEffectProduceExamTriggerId)],
  ["CardStatusEnchantChange", changeGrowth],
  ["InitialAdd", addInitial],
  ["PlayMovePositionTypeChange", liftLimit],
  ["LessonCountAdd", addCount],
  ...["Penetrate", "Aggressive", "FullPowerPoint", "LessonBuff", "ParameterBuff", "ParameterBuffMultiplePerTurn", "Review"].map((cost) => [`Cost${cost}Reduce`, lowerCost] as const),
]);

/** Makes the function that writes one grow effect into a card. `where` names the card in an error. */
export function customizer(tables: CustomizeTables): (card: Customized, grow: RawGrowEffect, where: string) => Customized {
  const find: Lookup = {
    effect: byId(tables.examEffects, "ProduceExamEffect"),
    trigger: byId(tables.examTriggers, "ProduceExamTrigger"),
    growth: byId(tables.statusEnchants, "ProduceCardStatusEnchant"),
    label: byId(tables.labels, "ProduceDescriptionLabel"),
  };
  return (card, grow, where) => {
    if (kindOf(grow) === "CostReduce") return { ...card, stamina: Math.max(0, card.stamina - grow.value) };
    const write = CHANGES.get(kindOf(grow)) ?? raiseNumber;
    return { ...card, pieces: write({ pieces: card.pieces, grow, find, where }) };
  };
}

/** Effects are swapped and added before numbers are raised, so that a number is raised on the effect the card then has. */
export const isNumberKind = (grow: RawGrowEffect): boolean => NUMBERS.has(kindOf(grow)) || kindOf(grow) === "LessonCountAdd";
