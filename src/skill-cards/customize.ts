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
import { textLines } from "./texts.ts";

/** A piece as the tables have it; `texts.ts` checks the text, type and target of what comes out. */
export type Piece = Readonly<Record<string, unknown>>;
/** A card on its way: its pieces and the stamina it costs. */
export type Customized = { pieces: Piece[]; stamina: number };

const END: Piece = { text: "", produceDescriptionType: "ProduceDescriptionType_PlainText", targetId: "" };
const kindOf = (grow: RawGrowEffect): string => grow.effectType.replace("ProduceCardGrowEffectType_", "");
const isDot = (piece: Piece): boolean => piece["targetId"] === "Label_StyleDot";
const isEnd = (piece: Piece): boolean => piece["text"] === "" && piece["produceDescriptionType"] === END["produceDescriptionType"];
const place = (name: string) => (piece: Piece): boolean => piece["examDescriptionType"] === `ExamDescriptionType_Customize${name}`;
const textOf = (pieces: readonly Piece[]): string => pieces.map((piece) => String(piece["text"])).join("").replaceAll(/<\/?nobr>/g, "");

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

/** A map of these entries; throws on a key there twice, of which a map would keep the last. */
export function uniqueMap<Value>(entries: readonly (readonly [string, Value])[], table: string): Map<string, Value> {
  const map = new Map(entries);
  if (map.size < entries.length) throw new Error(`${table}: ${entries.find(([key], i) => entries.findIndex(([other]) => other === key) !== i)?.[0] ?? "a row"} appears twice`);
  return map;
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

function byId<Row extends { id: string }>(rows: readonly Row[], table: string): (id: string, where: string) => Row {
  const map = uniqueMap(rows.map((row) => [row.id, row]), table);
  return (id, where) => {
    const row = map.get(id);
    if (row === undefined) throw new Error(`${where}: ${id || "(no id)"} is not in ${table}`);
    return row;
  };
}

/** Words of the tables to put into the text; throws when there are none, for the change would then not show. */
function wordsOf(raw: readonly unknown[], what: string, where: string): Piece[] {
  const pieces = piecesOf(raw, where);
  if (textOf(pieces).trim() === "") throw new Error(`${where}: ${what} has no words`);
  return pieces;
}

/**
 * The places of one kind in the lines of these effects. Throws unless each such line has one, so
 * that a line the game would change is never left as it was.
 */
function placesIn({ pieces, grow, find, where }: Change, effects: readonly string[], name: string): ReadonlySet<Piece> {
  const isOfKind = isOf(effects, find);
  const lines = pieces.flatMap((piece, i) => (isDot(piece) && isOfKind(piece) ? [i] : []));
  if (lines.length === 0) throw new Error(`${where}: ${grow.id} finds no effect to change`);
  if (pieces.filter((piece) => place(name)(piece) && isOfKind(piece)).length !== lines.length) throw new Error(`${where}: ${grow.id} does not find one ${name} in each line it changes`);
  return new Set(
    lines.map((start) => {
      const end = pieces.findIndex((piece, i) => i > start && isDot(piece));
      const found = pieces.slice(start, end === -1 ? undefined : end).find((piece) => place(name)(piece) && isOfKind(piece));
      if (found === undefined) throw new Error(`${where}: ${grow.id} does not find one ${name} in each line it changes`);
      return found;
    }),
  );
}

const isOf = (effects: readonly string[], find: Lookup) => (piece: Piece): boolean => {
  const id = piece["originProduceExamEffectId"];
  return typeof id === "string" && id !== "" && effects.includes(find.effect(id).effectType.replace("ProduceExamEffectType_", ""));
};

/** The line the new effect is, with its ・ first. */
function newLine({ grow, find, where }: Change): Piece[] {
  const line = wordsOf(find.effect(grow.playProduceExamEffectId).customizeProduceDescriptions, grow.playProduceExamEffectId, where);
  if (line[0] === undefined || !isDot(line[0])) throw new Error(`${where}: the customized text of ${grow.playProduceExamEffectId} is not a line with a ・`);
  return line;
}

const addEffect = (change: Change): Piece[] => fill(change.pieces, "EffectAdd", [...newLine(change), END], change.where);

function changeEffect(change: Change): Piece[] {
  const { pieces, grow, where } = change;
  const [target, ...others] = grow.targetPlayProduceExamEffectIds;
  const isTarget = (piece: Piece): boolean => piece["originProduceExamEffectId"] === target;
  if (target === undefined || others.length > 0 || pieces.filter((piece) => isTarget(piece) && isDot(piece)).length !== 1) throw new Error(`${where}: ${grow.id} does not change one line`);
  const [dot, ...words] = newLine(change);
  // The line keeps its condition, which is before the words, and its end; its ・ names the new effect.
  const marked = pieces.map((piece) => (isTarget(piece) && isDot(piece) ? (dot ?? piece) : piece));
  return swap(marked, (piece) => isTarget(piece) && !isDot(piece) && !isEnd(piece), words, `${where}: ${target} has no words to change`);
}

/** Swaps a condition's words: for playing the card, or for one effect, which can also lose it. */
function changeCondition({ pieces, grow, find, where }: Change, said: (trigger: RawExamTrigger) => readonly unknown[], newId: string): Piece[] {
  const [target, ...others] = grow.targetPlayEffectProduceExamTriggerIds;
  if (target === undefined || others.length > 0) throw new Error(`${where}: ${grow.id} does not change one condition`);
  const isOld = (piece: Piece): boolean => piece["originProduceExamTriggerId"] === target && !isEnd(piece);
  // The card has to say what the table says, or it is another use of the condition.
  if (textOf(pieces.filter(isOld)) !== textOf(piecesOf(said(find.trigger(target)), where))) throw new Error(`${where}: its text does not say the condition ${target} once`);
  return swap(pieces, isOld, newId === "" ? [] : wordsOf(said(find.trigger(newId)), newId, where), `${where}: ${target} says nothing`);
}

/** Puts the card's 成長 in place of the one it has, or after its effects. */
function changeGrowth({ pieces, grow, find, where }: Change): Piece[] {
  const words = [...wordsOf(find.growth(grow.produceCardStatusEnchantId).produceDescriptions, grow.produceCardStatusEnchantId, where), END];
  const isGrowth = (piece: Piece): boolean => typeof piece["originProduceCardStatusEnchantId"] === "string" && piece["originProduceCardStatusEnchantId"] !== "";
  // One 成長 is one run of pieces: of two, the table does not say which the new one replaces.
  if (pieces.filter((piece, i) => isGrowth(piece) && pieces[i - 1]?.["originProduceCardStatusEnchantId"] !== piece["originProduceCardStatusEnchantId"]).length > 1) throw new Error(`${where}: ${grow.id} finds more than one 成長`);
  return pieces.some(isGrowth) ? swap(pieces, isGrowth, words, where) : fill(pieces, "EffectAdd", words, where, "after");
}

const INITIAL_LABEL = "Description_ProduceCardIsInitial";
const COUNT_LABEL = "Description_LessonCountAdd_CountSection";

const addInitial = ({ pieces, find, where }: Change): Piece[] => fill(pieces, "InitialAdd", [...wordsOf(find.label(INITIAL_LABEL).produceDescriptions, INITIAL_LABEL, where), END], where);

function liftLimit({ pieces, grow, where }: Change): Piece[] {
  if (grow.playMovePositionType !== "ProduceCardMovePositionType_Grave") throw new Error(`${where}: ${grow.id} moves the card to ${grow.playMovePositionType}`);
  return swap(pieces, (piece) => piece["produceCardMovePositionType"] === "ProduceCardMovePositionType_Lost", [], `${where}: ${grow.id} finds no レッスン中1回 to take away`);
}

function addCount(change: Change): Piece[] {
  const { pieces, grow, find, where } = change;
  const places = placesIn(change, PARAMETER_EFFECTS, "LessonCountAdd");
  const section = wordsOf(find.label(COUNT_LABEL).produceDescriptions, COUNT_LABEL, where);
  if (section.filter(place("EffectCount")).length !== 1) throw new Error(`${where}: ${COUNT_LABEL} does not have one place for the count`);
  const counted = section.map((piece) => (place("EffectCount")(piece) ? { ...piece, text: String(1 + grow.value) } : piece));
  return pieces.flatMap((piece) => (places.has(piece) ? counted : [piece]));
}

/** What each grow effect that lowers a cost in the text lowers: the cost's words are this and 消費. */
const COSTS: ReadonlyMap<string, string> = new Map([
  ["CostPenetrateReduce", "体力"],
  ["CostAggressiveReduce", "やる気"],
  ["CostFullPowerPointReduce", "全力値"],
  ["CostLessonBuffReduce", "集中"],
  ["CostParameterBuffReduce", "好調"],
  ["CostParameterBuffMultiplePerTurnReduce", "絶好調"],
  ["CostReviewReduce", "好印象"],
]);

/** Lowers a cost that is in the text; one that comes to nothing is not said. */
function lowerCost({ pieces, grow, where }: Change): Piece[] {
  const isCost = (piece: Piece): boolean => piece["isCost"] === true;
  const [cost, ...others] = pieces.filter(place("CostValue"));
  const said = textOf(pieces.filter(isCost));
  const named = `${COSTS.get(kindOf(grow)) ?? "?"}消費${String(cost?.["text"])}`;
  if (cost === undefined || others.length > 0 || textLines(pieces, where)[0]?.pieces.join("") !== said || (said !== named && said !== `${named}ターン`)) throw new Error(`${where}: ${grow.id} does not find its one cost in ${JSON.stringify(said)}`);
  const less = raised(cost, -grow.value, where);
  return Number(less["text"]) > 0 ? pieces.map((piece) => (piece === cost ? less : piece)) : pieces.filter((piece) => !isCost(piece));
}

function raiseNumber(change: Change): Piece[] {
  const { pieces, grow, where } = change;
  const rule = NUMBERS.get(kindOf(grow));
  if (rule === undefined) throw new Error(`${where}: ${grow.id} is of a kind that is not known: ${kindOf(grow)}`);
  const places = placesIn(change, rule.effects, rule.number);
  return pieces.map((piece) => (places.has(piece) ? raised(piece, grow.value / rule.unit, where) : piece));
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
  ...[...COSTS.keys()].map((kind) => [kind, lowerCost] as const),
]);

/** Makes the function that writes one grow effect into a card. `where` names the card in an error. */
export function customizer(tables: CustomizeTables): (card: Customized, grow: RawGrowEffect, where: string) => Customized {
  const effect = byId(tables.examEffects, "ProduceExamEffect");
  const trigger = byId(tables.examTriggers, "ProduceExamTrigger");
  const growth = byId(tables.statusEnchants, "ProduceCardStatusEnchant");
  const label = byId(tables.labels, "ProduceDescriptionLabel");
  return (card, grow, where) => {
    const unit = NUMBERS.get(kindOf(grow))?.unit ?? 1;
    const isChangeOfNumber = isNumberKind(grow) || /^Cost\w*Reduce$/.test(kindOf(grow));
    if (isChangeOfNumber && (grow.value <= 0 || !Number.isInteger(grow.value / unit))) throw new Error(`${where}: ${grow.id} changes a number by ${grow.value}`);
    if (kindOf(grow) === "CostReduce") return { ...card, stamina: Math.max(0, card.stamina - grow.value) };
    const find: Lookup = { effect: (id) => effect(id, where), trigger: (id) => trigger(id, where), growth: (id) => growth(id, where), label: (id) => label(id, where) };
    const write = CHANGES.get(kindOf(grow)) ?? raiseNumber;
    return { ...card, pieces: write({ pieces: card.pieces, grow, find, where }) };
  };
}

/** Effects are swapped and added before numbers are raised, so that a number is raised on the effect the card then has. */
export const isNumberKind = (grow: RawGrowEffect): boolean => NUMBERS.has(kindOf(grow)) || kindOf(grow) === "LessonCountAdd";
