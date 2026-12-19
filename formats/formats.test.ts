import { describe, expect, test } from "bun:test";
import { parse as parseIdols } from "./idols.v1.ts";
import { parse as parseItems } from "./items.v1.ts";
import { parse as parseLatest } from "./latest.v1.ts";
import { parse as parseLatestV2 } from "./latest.v2.ts";
import { parse as parseCustomizedTexts } from "./skill-card-customized-texts.v1.ts";
import { parse as parseSkillCardTexts } from "./skill-card-texts.v1.ts";
import { parse as parseSkillCards } from "./skill-cards.v1.ts";
import { parse as parseSupportCards } from "./support-cards.v1.ts";

/** The message `parse` throws for `data`, or "accepted". */
function refusal(parse: (data: unknown) => unknown, data: unknown): string {
  try {
    parse(data);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  return "accepted";
}

describe("idols v1", () => {
  const good = { formatVersion: 1, idols: [{ id: "hski", name: "花海咲季" }, { id: "ttmr", name: "月村手毬" }, { id: "fktn", name: "藤田ことね" }] };

  test("accepts a list of idols and returns it", () => {
    expect<unknown>(parseIdols(good)).toEqual(good);
  });

  test("names the place of a bad value", () => {
    expect(refusal(parseIdols, { ...good, idols: [good.idols[0], good.idols[1], { id: "fktn", name: 3 }] })).toBe("idols v1: idols.2.name: Invalid type: Expected string but received 3");
  });

  test("refuses an id listed twice, an empty list, a key it does not name, another version, an id of another shape", () => {
    expect(refusal(parseIdols, { ...good, idols: [good.idols[0], good.idols[1], { id: "hski", name: "another" }] })).toBe("idols v1: idols.2: this id appears earlier in the list");
    expect(refusal(parseIdols, { ...good, idols: [] })).toBe("idols v1: idols: the list is empty");
    expect(refusal(parseIdols, { ...good, extra: true })).toContain("idols v1: extra:");
    expect(refusal(parseIdols, { ...good, formatVersion: 2 })).toContain("idols v1: formatVersion:");
    expect(refusal(parseIdols, { ...good, idols: [{ id: "HSKI", name: "x" }] })).toContain("idols.0.id: an idol id is four lowercase letters or digits");
    expect(refusal(parseIdols, null)).toContain("idols v1: (file):");
  });
});

describe("items v1", () => {
  const item = { id: "pitem_01-3-001", name: "アイテム", assetId: "img_general_pitem_3-001", rarity: "SSR", plan: "free", originSupportCard: null, originIdolCard: "i_card-hski-3-000" };
  const good = { formatVersion: 1, items: [item, { ...item, id: "pitem_01-3-002", cap: 2 }] };

  test("accepts items with and without a cap", () => {
    expect<unknown>(parseItems(good)).toEqual(good);
  });

  test("refuses an id listed twice, an empty list, an unknown rarity, a cap of 0, a missing origin", () => {
    expect(refusal(parseItems, { ...good, items: [item, item] })).toBe("items v1: items.1: this id appears earlier in the list");
    expect(refusal(parseItems, { ...good, items: [] })).toBe("items v1: items: the list is empty");
    expect(refusal(parseItems, { ...good, items: [{ ...item, rarity: "UR" }] })).toContain("items v1: items.0.rarity:");
    expect(refusal(parseItems, { ...good, items: [{ ...item, cap: 0 }] })).toContain("items v1: items.0.cap:");
    const { originSupportCard: _dropped, ...withoutOrigin } = item;
    expect(refusal(parseItems, { ...good, items: [withoutOrigin] })).toContain("items v1: items.0.originSupportCard:");
  });
});

describe("skill-card-customized-texts v1", () => {
  const text = (...steps: number[]) => ({ steps, stamina: 4, lines: [{ bullet: true, pieces: ["元気", "+", "4"] }] });
  const card = { id: "p_card-01-men-1_005", upgrade: 1, kinds: [{ id: "a", last: 2 }, { id: "b", last: 1 }], texts: [text(0, 1), text(1, 0), text(1, 1), text(2, 0), text(2, 1)] };
  const good = { formatVersion: 1, cards: [card, { ...card, upgrade: 2 }] };
  const withCard = (over: object) => ({ ...good, cards: [{ ...card, ...over }] });
  const said = (over: object): string => refusal(parseCustomizedTexts, withCard(over));

  test("accepts a card with every combination of its kinds' steps but none", () => {
    expect<unknown>(parseCustomizedTexts(good)).toEqual(good);
  });

  test("refuses a combination that is missing, there twice, or not one of the card's kinds", () => {
    expect(said({ texts: card.texts.slice(1) })).toBe("skill-card-customized-texts v1: cards.0: a combination of steps is missing");
    expect(said({ texts: [...card.texts.slice(1), text(2, 1)] })).toBe("skill-card-customized-texts v1: cards.0: a combination of steps appears twice");
    for (const bad of [text(0, 0), text(3, 0), text(1), text(1, 1, 1)]) expect(said({ texts: [...card.texts.slice(1), bad] })).toContain("a text's steps are not steps of the card's kinds");
  });

  test("refuses a kind or a level listed twice, a card with no kind, an empty list, a line or stamina the game would not write", () => {
    expect(said({ kinds: [{ id: "a", last: 2 }, { id: "a", last: 1 }] })).toContain("a customization kind appears twice");
    expect(refusal(parseCustomizedTexts, { ...good, cards: [card, card] })).toBe("skill-card-customized-texts v1: cards: a card id appears twice at one upgrade level");
    expect(said({ kinds: [], texts: [] })).toContain("cards.0.kinds:");
    expect(refusal(parseCustomizedTexts, { ...good, cards: [] })).toBe("skill-card-customized-texts v1: cards: the list is empty");
    const only = { kinds: [{ id: "a", last: 1 }] };
    expect(said({ ...only, texts: [{ ...text(1), lines: [] }] })).toContain("cards.0.texts.0.lines:");
    expect(said({ ...only, texts: [{ ...text(1), lines: [{ bullet: false, pieces: ["a\nb"] }] }] })).toContain("holds a line break");
    expect(said({ ...only, texts: [{ ...text(1), stamina: -1 }] })).toContain("cards.0.texts.0.stamina:");
    expect(said({ extra: 1 })).toContain("cards.0.extra:");
  });
});

describe("skill-card-texts v1", () => {
  const card = { id: "p_card-01-men-1_005", upgrade: 2, stamina: 0, noDuplicates: false, lines: [{ bullet: true, pieces: ["元気", "+", "4"] }] };
  const good = { formatVersion: 1, cards: [{ ...card, upgrade: 1 }, card] };
  const withCard = (over: object) => ({ ...good, cards: [{ ...card, ...over }] });

  test("accepts a card at several levels", () => {
    expect<unknown>(parseSkillCardTexts(good)).toEqual(good);
  });

  test("refuses a level listed twice, an empty list, a text or a piece with nothing in it, a stamina below 0, an unknown key", () => {
    expect(refusal(parseSkillCardTexts, { ...good, cards: [card, card] })).toBe("skill-card-texts v1: cards: a card id appears twice at one upgrade level");
    expect(refusal(parseSkillCardTexts, { ...good, cards: [] })).toBe("skill-card-texts v1: cards: the list is empty");
    expect(refusal(parseSkillCardTexts, withCard({ lines: [] }))).toContain("skill-card-texts v1: cards.0.lines:");
    expect(refusal(parseSkillCardTexts, withCard({ lines: [{ bullet: true, pieces: [] }] }))).toContain("cards.0.lines.0.pieces:");
    for (const bad of ["", "a\nb", "a\rb", "a\u2028b", "a\u2029b"]) expect(refusal(parseSkillCardTexts, withCard({ lines: [{ bullet: true, pieces: ["元気", bad] }] }))).toContain("cards.0.lines.0.pieces.1: a piece is empty or holds a line break");
    expect(refusal(parseSkillCardTexts, withCard({ stamina: -1 }))).toContain("cards.0.stamina:");
    expect(refusal(parseSkillCardTexts, withCard({ cost: 3 }))).toContain("cards.0.cost:");
  });
});

describe("latest v2", () => {
  const sha256 = "43faaaa1".padEnd(64, "0");
  const entry = (format: string) => ({ format, formatVersion: 1, release: "20261219T0108Z-43faaaa1", path: `data/${format}/v1/20261219T0108Z-43faaaa1.json`, sha256, entries: 3 });
  const good = { pointerVersion: 2, files: [entry("idols"), entry("skill-card-texts"), entry("a-format-of-later")] };

  test("accepts a format it has never heard of, which version 1 refuses", () => {
    expect<unknown>(parseLatestV2(good)).toEqual(good);
    expect(refusal(parseLatest, { ...good, pointerVersion: 1 })).toContain("latest v1: files.1.format:");
  });

  test("refuses what version 1 refuses: a path or a name that does not fit, a format listed twice, no release", () => {
    expect(refusal(parseLatestV2, { ...good, files: [{ ...entry("idols"), path: "data/items/v1/x.json" }] })).toContain("the path is not data/<format>/v<version>/<release>.json");
    expect(refusal(parseLatestV2, { ...good, files: [{ ...entry("idols"), sha256: "1".repeat(64) }] })).toContain("the release's name does not end with");
    expect(refusal(parseLatestV2, { ...good, files: [entry("idols"), entry("idols")] })).toBe("latest v2: files.1: this format and version appear earlier in the list");
    expect(refusal(parseLatestV2, { ...good, files: [] })).toBe("latest v2: files: the pointer names no release");
    expect(refusal(parseLatestV2, { ...good, files: [entry("../idols")] })).toContain("a format's name is lowercase letters and hyphens");
    expect(refusal(parseLatestV2, { ...good, pointerVersion: 1 })).toContain("latest v2: pointerVersion:");
  });
});

describe("skill-cards v1", () => {
  const card = {
    id: "p_card-01-act-1_002",
    upgrade: 0,
    name: "カード",
    plan: "sense",
    rarity: "R",
    type: "active",
    order: "21010020000002",
    guideLabels: ["好調を増加するスキルカード"],
    art: { asset: "img_general_skillcard_act-1_002", perIdol: false },
    customization: { limit: 0, kinds: [] },
    origin: { tag: "none", supportCard: null, idolCard: null },
  };
  const good = {
    formatVersion: 1,
    cards: [card, { ...card, upgrade: 1, customization: { limit: 2, kinds: [{ id: "k", steps: [{ step: 1, label: "好調+" }] }] } }],
    memoryAbilities: [{ id: "a", groups: ["produce_group-003"], card: "p_card-01-act-1_002" }, { id: "b", groups: [] }],
  };

  test("accepts cards at several levels and abilities with and without a card", () => {
    expect<unknown>(parseSkillCards(good)).toEqual(good);
  });

  test("refuses a card listed twice at one level, an ability listed twice, an unknown type or tag, an empty card list", () => {
    expect(refusal(parseSkillCards, { ...good, cards: [card, card] })).toBe("skill-cards v1: cards: a card id appears twice at one upgrade level");
    expect(refusal(parseSkillCards, { ...good, memoryAbilities: [{ id: "a", groups: [] }, { id: "a", groups: [] }] })).toBe("skill-cards v1: memoryAbilities: an ability id appears twice");
    expect(refusal(parseSkillCards, { ...good, cards: [{ ...card, type: "support" }] })).toContain("skill-cards v1: cards.0.type:");
    expect(refusal(parseSkillCards, { ...good, cards: [{ ...card, origin: { ...card.origin, tag: "idol-unique" } }] })).toContain("skill-cards v1: cards.0.origin.tag:");
    expect(refusal(parseSkillCards, { ...good, cards: [] })).toBe("skill-cards v1: cards: the list is empty");
  });
});

describe("support-cards v1", () => {
  const card = {
    id: "s_card-3-0001",
    name: "カード",
    assetId: "csprt-3-0001",
    type: "vocal",
    rarity: "ssr",
    plan: "sense",
    breakpoints: [
      {
        minLevel: 1,
        effects: [
          { stat: "vocal", value: 30, kind: "item", itemId: "pitem-x", itemName: "アイテム", cap: 2, trigger: { occasion: "StartShop", conditions: [{ kind: "vocal", min: 400, max: 0 }], scenario: "hif_memory" } },
          { stat: "vocal", value: 85, kind: "skill", trigger: { occasion: "EndLesson", filters: [{ family: "lessonStat", member: "vocal" }] }, bonus: true },
          { stat: "dance", value: 20, kind: "event" },
        ],
        eventBonusPermil: 500,
      },
    ],
    items: [{ itemId: "pitem-x", itemName: "アイテム", assetId: "img_general_pitem_9-999", cap: 2, drinks: { perFire: 1, trigger: { occasion: "StartShop" } } }],
    spRate: true,
  };
  const good = { formatVersion: 1, levelLimits: { r: [20, 25, 30, 35, 40], sr: [30, 35, 40, 45, 50], ssr: [40, 45, 50, 55, 60] }, cards: [card], unread: [{ cardId: "s_card-3-0001", cardName: "カード", reason: "s_card-3-0001 sk: trigger x has a piece of unknown kind: y" }] };

  test("accepts a card with every kind of effect, a granted item, the SP-rate mark, and an unread effect", () => {
    expect<unknown>(parseSupportCards(good)).toEqual(good);
  });

  test("names the place of a bad value deep in a card", () => {
    const bad = structuredClone(good);
    Object.assign(bad.cards[0]?.breakpoints[0]?.effects[1]?.trigger?.filters?.[0] ?? {}, { family: "weather" });
    expect(refusal(parseSupportCards, bad)).toContain("support-cards v1: cards.0.breakpoints.0.effects.1.trigger.filters.0.family:");
  });

  test("refuses a card listed twice, an empty list, a card without a breakpoint, four level limits, spRate false", () => {
    expect(refusal(parseSupportCards, { ...good, cards: [card, card] })).toBe("support-cards v1: cards: a card id appears twice");
    expect(refusal(parseSupportCards, { ...good, cards: [] })).toBe("support-cards v1: cards: the list is empty");
    expect(refusal(parseSupportCards, { ...good, cards: [{ ...card, breakpoints: [] }] })).toBe("support-cards v1: cards.0.breakpoints: a card has no breakpoint");
    expect(refusal(parseSupportCards, { ...good, levelLimits: { ...good.levelLimits, r: [20, 25, 30, 35] } })).toContain("support-cards v1: levelLimits.r");
    expect(refusal(parseSupportCards, { ...good, cards: [{ ...card, spRate: false }] })).toContain("support-cards v1: cards.0.spRate:");
    expect(refusal(parseSupportCards, { ...good, unread: [good.unread[0], good.unread[0]] })).toBe("support-cards v1: unread: a card's reason appears twice");
  });
});

describe("latest v1", () => {
  const sha256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const file = { format: "idols", formatVersion: 1, release: "20261110T0300Z-ba7816bf", path: "data/idols/v1/20261110T0300Z-ba7816bf.json", sha256, entries: 13 };
  const good = { pointerVersion: 1, files: [file, { ...file, format: "items", path: "data/items/v1/20261110T0300Z-ba7816bf.json" }] };

  test("accepts a pointer naming one release per format", () => {
    expect<unknown>(parseLatest(good)).toEqual(good);
  });

  test("refuses a path that is not the release's, a name that does not carry the hash, a format twice, an empty pointer", () => {
    expect(refusal(parseLatest, { ...good, files: [{ ...file, path: "data/items/v1/20261110T0300Z-ba7816bf.json" }] })).toBe("latest v1: files.0: the path is not data/<format>/v<version>/<release>.json");
    expect(refusal(parseLatest, { ...good, files: [{ ...file, release: "20261110T0300Z-00000000", path: "data/idols/v1/20261110T0300Z-00000000.json" }] })).toBe("latest v1: files.0: the release's name does not end with the first 8 digits of its SHA-256");
    expect(refusal(parseLatest, { ...good, files: [file, file] })).toBe("latest v1: files.1: this format and version appear earlier in the list");
    expect(refusal(parseLatest, { ...good, files: [] })).toBe("latest v1: files: the pointer names no release");
    expect(refusal(parseLatest, { ...good, files: [{ ...file, format: "scores" }] })).toContain("latest v1: files.0.format:");
    expect(refusal(parseLatest, { ...good, files: [{ ...file, entries: 0 }] })).toContain("latest v1: files.0.entries:");
    for (const stamp of ["20261310T0300Z", "20261132T0300Z", "20261110T2400Z", "20261110T0360Z"]) {
      expect(refusal(parseLatest, { ...good, files: [{ ...file, release: `${stamp}-ba7816bf`, path: `data/idols/v1/${stamp}-ba7816bf.json` }] })).toBe("latest v1: files.0.release: a release is named <YYYYMMDDTHHMM>Z-<8 hex digits>");
    }
  });
});
