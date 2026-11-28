import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { createGame } from "../engine";
import { chance, flip3, freeze, mod, n } from "./cards";
import {
  ASHA,
  BEN,
  CHI,
  DEV,
  NOW,
  THREE,
  continueAll,
  game,
  hitBy,
  kinds,
  lineOf,
  numbersOf,
  play,
  refusal,
  status,
  stayAll,
  stayBy,
} from "./kit";

describe("setup", () => {
  it("gives the same deck and dealer for the same seed", () => {
    const a = createGame(THREE, DEFAULT_CONFIG, 7, NOW);
    const b = createGame(THREE, DEFAULT_CONFIG, 7, NOW);
    expect(a.deck).toEqual(b.deck);
    expect(a.dealer).toBe(b.dealer);
  });

  it("picks the first dealer from the seed (F3)", () => {
    const dealers = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
        (seed) => createGame(THREE, DEFAULT_CONFIG, seed, NOW).dealer,
      ),
    );
    expect(dealers.size).toBeGreaterThan(1);
  });
});

describe("the deal (spec 6.1)", () => {
  it("starts after the dealer and ends with them", () => {
    const s = game([n(1), n(2), n(3)], { dealer: ASHA.id });
    expect(numbersOf(s, BEN.id)).toEqual([1]);
    expect(numbersOf(s, CHI.id)).toEqual([2]);
    expect(numbersOf(s, ASHA.id)).toEqual([3]);
    expect(s.turn).toBe(BEN.id);
  });

  it("passes the dealer on each round", () => {
    let s = game([n(1), n(2), n(3)]);
    expect(s.dealer).toBe(CHI.id);
    s = continueAll(stayAll(s));
    expect(s.dealer).toBe(ASHA.id);
    expect(s.round).toBe(2);
  });

  it("pauses for an action card dealt, until it's placed", () => {
    const s = game([n(1), freeze(), n(3)]);
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id });
    expect(lineOf(s, CHI.id)).toEqual([]);
    const after = play(s, BEN.id, { type: "target", playerId: ASHA.id });
    expect(status(after, ASHA.id)).toBe("frozen");
    expect(numbersOf(after, CHI.id)).toEqual([3]);
  });

  it("still deals to a player Flip Three'd before their turn in the deal, if active (F5)", () => {
    const s = play(game([flip3(), n(5), n(6), n(7), n(8), n(9)]), ASHA.id, {
      type: "target",
      playerId: CHI.id,
    });
    expect(numbersOf(s, CHI.id)).toEqual([5, 6, 7, 9]);
    expect(lineOf(s, CHI.id)).toHaveLength(5);
    expect(numbersOf(s, BEN.id)).toEqual([8]);
  });

  it("skips a player frozen before the deal reaches them", () => {
    const s = play(game([freeze(), n(4), n(5)]), ASHA.id, { type: "target", playerId: CHI.id });
    expect(status(s, CHI.id)).toBe("frozen");
    expect(numbersOf(s, CHI.id)).toEqual([]);
    expect(numbersOf(s, BEN.id)).toEqual([4]);
    expect(s.turn).toBe(ASHA.id);
  });

  it("skips a player busted by a Flip Three before the deal reaches them", () => {
    const s = play(game([flip3(), n(5), n(5), n(4)]), ASHA.id, {
      type: "target",
      playerId: CHI.id,
    });
    expect(status(s, CHI.id)).toBe("busted");
    expect(numbersOf(s, BEN.id)).toEqual([4]);
  });

  it("ends the round when a Flip 7 comes during the deal, before everyone is dealt", () => {
    // Asha's dealt Flip Three, on herself, chains through the two others drawn into it.
    let s = game([flip3(), flip3(), n(1), n(2), flip3(), n(3), n(4), n(5), n(6), n(7)], {
      seats: [ASHA, BEN, CHI, DEV],
      dealer: DEV.id,
    });
    for (let i = 0; i < 3; i++) s = play(s, ASHA.id, { type: "target", playerId: ASHA.id });
    expect(s.phase).toBe("summary");
    expect(s.summary?.flip7By).toBe(ASHA.id);
    expect(s.summary?.reason).toBe("flip7");
    expect(s.summary?.rows.find((r) => r.id === BEN.id)?.line).toEqual([]);
    expect(s.summary?.rows.find((r) => r.id === ASHA.id)?.points).toBe(28 + 15);
  });
});

describe("turns (spec 6.2)", () => {
  it("refuses Stay with no cards, but allows it with only a modifier or a Second Chance", () => {
    // Asha's dealt card freezes Ben; Ben's line is the Freeze card only, so Chi gets a card.
    let s = game([freeze(), n(6)]);
    s = play(s, ASHA.id, { type: "target", playerId: BEN.id });
    expect(lineOf(s, ASHA.id)).toEqual([]);
    expect(s.turn).toBe(ASHA.id);
    expect(refusal(s, ASHA.id, { type: "stay" })).toBe("You need a card before you can stay");

    const withModifier = game([mod("+6"), n(1), n(2)]);
    expect(stayBy(withModifier, ASHA.id).players[ASHA.id]?.status).toBe("stayed");

    const withChance = game([chance(), n(1), n(2)]);
    expect(stayBy(withChance, ASHA.id).players[ASHA.id]?.status).toBe("stayed");
  });

  it("skips stayed, busted and frozen players", () => {
    let s = game([n(1), n(2), n(3), n(1)]);
    s = hitBy(s, ASHA.id);
    expect(status(s, ASHA.id)).toBe("busted");
    expect(s.turn).toBe(BEN.id);
    s = stayBy(s, BEN.id);
    expect(s.turn).toBe(CHI.id);
    s = hitBy(s, CHI.id);
    expect(s.turn).toBe(CHI.id);
  });

  it("keeps the last active player taking turns until they stay, bust or Flip 7", () => {
    let s = game([n(1), n(2), n(3), n(4), n(5)]);
    s = stayBy(s, ASHA.id);
    s = stayBy(s, BEN.id);
    s = hitBy(s, CHI.id);
    s = hitBy(s, CHI.id);
    expect(s.turn).toBe(CHI.id);
    expect(numbersOf(s, CHI.id)).toEqual([3, 4, 5]);
  });

  it("refuses moves out of turn with a reason", () => {
    const s = game([n(1), n(2), n(3)]);
    expect(refusal(s, BEN.id, { type: "hit" })).toBe("It's not your turn");
    expect(refusal(s, BEN.id, { type: "target", playerId: ASHA.id })).toBe("It's not your choice");
  });

  it("refuses a move before the revealed cards have played out, quietly", () => {
    const s = game([n(1), n(2), n(3)]);
    expect(s.actsFrom).toBeGreaterThan(NOW);
    expect(refusal(s, ASHA.id, { type: "hit" }, { at: s.actsFrom - 1 })).toBe("Wait for the cards");
  });
});

describe("bust and Second Chance (spec 6.2, 7)", () => {
  it("busts on a duplicate number, scoring 0 whatever modifiers are in the line", () => {
    let s = game([n(8), n(1), n(2), mod("x2"), mod("+10"), n(8)]);
    s = hitBy(stayBy(stayBy(hitBy(s, ASHA.id), BEN.id), CHI.id), ASHA.id);
    s = hitBy(s, ASHA.id);
    expect(status(s, ASHA.id)).toBe("busted");
    expect(s.summary?.rows.find((r) => r.id === ASHA.id)?.points).toBe(0);
    expect(kinds(s)).toContain("bust");
  });

  it("keeps the busting card in the line, marked, until the round ends", () => {
    const s = hitBy(game([n(4), n(1), n(2), n(4)]), ASHA.id);
    const dup = s.players[ASHA.id]?.duplicateId;
    expect(lineOf(s, ASHA.id).map((c) => c.id)).toContain(dup);
  });

  it("saves a duplicate with a Second Chance: both are discarded and the player stays in", () => {
    let s = game([chance(), n(1), n(2), n(7), n(7)]);
    s = hitBy(stayBy(stayBy(hitBy(s, ASHA.id), BEN.id), CHI.id), ASHA.id);
    expect(status(s, ASHA.id)).toBe("active");
    expect(numbersOf(s, ASHA.id)).toEqual([7]);
    expect(s.players[ASHA.id]?.line.some((c) => c.kind === "action")).toBe(false);
    expect(s.discard).toHaveLength(2);
    expect(kinds(s)).toContain("saved");
  });

  it("makes a second Second Chance go to an active player without one", () => {
    let s = game([chance(), n(1), n(2), chance()]);
    s = hitBy(s, ASHA.id);
    expect(s.pending).toMatchObject({ kind: "give", by: ASHA.id });
    expect(refusal(s, ASHA.id, { type: "give", playerId: ASHA.id })).toBe(
      "Give it to someone else",
    );
    s = play(s, ASHA.id, { type: "give", playerId: CHI.id });
    expect(s.players[CHI.id]?.line.some((c) => c.kind === "action")).toBe(true);
  });

  it("refuses giving a Second Chance to someone who has one", () => {
    let s = game([chance(), chance(), n(1), n(2), chance()], {
      seats: [ASHA, BEN, CHI, DEV],
      dealer: DEV.id,
    });
    s = hitBy(s, ASHA.id);
    expect(s.pending).toMatchObject({ kind: "give", by: ASHA.id });
    expect(refusal(s, ASHA.id, { type: "give", playerId: BEN.id })).toBe(
      "They already have a Second Chance",
    );
    s = play(s, ASHA.id, { type: "give", playerId: DEV.id });
    expect(kinds(s)).toContain("give");
  });

  it("discards a spare Second Chance when nobody is eligible", () => {
    let s = game([chance(), chance(), chance(), chance()]);
    s = hitBy(s, ASHA.id);
    expect(s.pending).toBeNull();
    expect(kinds(s)).toContain("discarded");
  });

  it("gives a spare Second Chance with one eligible player to them without asking (F8)", () => {
    let s = game([chance(), n(1), chance(), chance()]);
    s = hitBy(s, ASHA.id);
    expect(s.pending).toBeNull();
    expect(s.players[BEN.id]?.line.some((c) => c.kind === "action")).toBe(true);
  });

  it("discards unused Second Chances at the round's end", () => {
    let s = game([chance(), n(1), n(2)]);
    s = stayBy(stayBy(stayBy(s, ASHA.id), BEN.id), CHI.id);
    expect(s.phase).toBe("summary");
    expect(s.discard.some((c) => c.kind === "action" && c.action === "secondChance")).toBe(true);
  });

  it("never busts on a modifier", () => {
    let s = game([mod("+4"), n(1), n(2), mod("+4")]);
    s = hitBy(s, ASHA.id);
    expect(status(s, ASHA.id)).toBe("active");
  });
});
