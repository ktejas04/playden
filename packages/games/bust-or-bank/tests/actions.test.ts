import { describe, expect, it } from "vitest";
import { chance, flip3, freeze, mod, n } from "./cards";
import {
  ASHA,
  BEN,
  CHI,
  DEV,
  game,
  hitBy,
  kinds,
  lineOf,
  numbersOf,
  play,
  refusal,
  status,
  stayBy,
  totalOf,
} from "./kit";

/** A table where it's Asha's turn and she has just drawn `card` (Asha 1, Ben 2, Chi 3 dealt). */
const drawn = (...cards: ReturnType<typeof n>[]) =>
  hitBy(game([n(1), n(2), n(3), ...cards]), ASHA.id);

describe("Freeze (spec 7)", () => {
  it("can target yourself, and banks your line", () => {
    let s = drawn(freeze());
    expect(s.pending).toMatchObject({ kind: "target", by: ASHA.id });
    s = play(s, ASHA.id, { type: "target", playerId: ASHA.id });
    expect(status(s, ASHA.id)).toBe("frozen");
    s = stayBy(stayBy(s, BEN.id), CHI.id);
    expect(totalOf(s, ASHA.id)).toBe(1);
  });

  it("banks 0 for a player frozen with no cards", () => {
    let s = play(game([freeze()]), ASHA.id, { type: "target", playerId: BEN.id });
    expect(status(s, BEN.id)).toBe("frozen");
    expect(numbersOf(s, BEN.id)).toEqual([]);
    s = hitBy(s, ASHA.id);
    expect(s.summary).toBeNull();
    expect(totalOf(s, BEN.id)).toBe(0);
  });

  it("puts the card in the target's line, scoring nothing", () => {
    const s = play(drawn(freeze()), ASHA.id, { type: "target", playerId: BEN.id });
    expect(lineOf(s, BEN.id).map((c) => c.kind)).toEqual(["number", "action"]);
  });

  it("goes on the only active player without a choice (F8)", () => {
    let s = game([n(1), n(2), n(3), freeze()]);
    s = stayBy(stayBy(s, ASHA.id), BEN.id);
    s = hitBy(s, CHI.id);
    expect(s.pending).toBeNull();
    expect(status(s, CHI.id)).toBe("frozen");
    expect(s.phase).toBe("summary");
  });

  it("can only target active players", () => {
    let s = game([n(1), n(2), n(3), n(4), freeze()]);
    s = stayBy(s, ASHA.id);
    s = hitBy(s, BEN.id);
    s = hitBy(s, CHI.id);
    expect(s.pending).toMatchObject({ kind: "target", by: CHI.id });
    expect(refusal(s, CHI.id, { type: "target", playerId: ASHA.id })).toBe(
      "Choose a player who's still in the round",
    );
    expect(refusal(s, CHI.id, { type: "target", playerId: "nobody" })).toBe(
      "Choose a player who's still in the round",
    );
  });

  it("refuses Hit while a target choice is open", () => {
    const s = drawn(freeze());
    expect(refusal(s, ASHA.id, { type: "hit" })).toBe("Choose a player first");
  });
});

describe("Flip Three (spec 7)", () => {
  it("makes the target take three cards, one at a time", () => {
    const s = play(drawn(flip3(), n(7), n(8), n(9)), ASHA.id, { type: "target", playerId: BEN.id });
    expect(numbersOf(s, BEN.id)).toEqual([2, 7, 8, 9]);
    expect(s.turn).toBe(BEN.id);
  });

  it("stops on a bust", () => {
    const s = play(drawn(flip3(), n(2), n(8)), ASHA.id, { type: "target", playerId: BEN.id });
    expect(status(s, BEN.id)).toBe("busted");
    expect(numbersOf(s, BEN.id)).toEqual([2, 2]);
    expect(numbersOf(s, CHI.id)).toEqual([3]);
    expect(s.deck[0]).toMatchObject({ kind: "number", value: 8 });
  });

  it("stops on a Flip 7, which ends the round and discards pending actions", () => {
    let s = game([n(1), n(2), n(3), n(4), n(5), n(6), n(7), flip3(), freeze(), n(8), n(9), n(10)]);
    s = stayBy(stayBy(hitBy(s, ASHA.id), BEN.id), CHI.id);
    for (let i = 0; i < 4; i++) s = hitBy(s, ASHA.id);
    // Asha is the only one in, so her Flip Three goes on her; the 9 is her seventh number.
    expect(s.phase).toBe("summary");
    expect(s.summary?.flip7By).toBe(ASHA.id);
    expect(s.summary?.rows.find((r) => r.id === ASHA.id)?.points).toBe(40 + 15);
    expect(s.discard.some((c) => c.kind === "action" && c.action === "freeze")).toBe(true);
    expect(s.deck[0]).toMatchObject({ kind: "number", value: 10 });
  });

  it("keeps or passes a Second Chance drawn in it at once", () => {
    const s = play(drawn(flip3(), chance(), n(2), n(9)), ASHA.id, {
      type: "target",
      playerId: BEN.id,
    });
    expect(status(s, BEN.id)).toBe("active");
    expect(numbersOf(s, BEN.id)).toEqual([2, 9]);
    expect(kinds(s)).toEqual(expect.arrayContaining(["kept", "saved"]));
  });

  it("makes a Freeze or Flip Three drawn in it wait until all three are drawn", () => {
    let s = play(drawn(flip3(), freeze(), n(7), n(8)), ASHA.id, {
      type: "target",
      playerId: BEN.id,
    });
    expect(numbersOf(s, BEN.id)).toEqual([2, 7, 8]);
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id });
    s = play(s, BEN.id, { type: "target", playerId: CHI.id });
    expect(status(s, CHI.id)).toBe("frozen");
  });

  it("drops deferred actions if the target busted", () => {
    const s = play(drawn(flip3(), freeze(), n(2)), ASHA.id, { type: "target", playerId: BEN.id });
    expect(status(s, BEN.id)).toBe("busted");
    expect(s.pending).toBeNull();
    expect(s.discard.some((c) => c.kind === "action" && c.action === "freeze")).toBe(true);
  });

  it("counts every card toward the three, a saved duplicate included", () => {
    const s = play(game([chance(), n(1), n(2), flip3(), n(1), mod("+4"), n(9), n(10)]), ASHA.id, {
      type: "hit",
    });
    const t = play(s, ASHA.id, { type: "target", playerId: ASHA.id });
    expect(numbersOf(t, ASHA.id)).toEqual([1, 9]);
    expect(lineOf(t, ASHA.id).some((c) => c.kind === "modifier")).toBe(true);
    expect(t.deck[0]).toMatchObject({ kind: "number", value: 10 });
  });

  it("resolves deferred actions in draw order, a Flip Three among them running fully first (F6)", () => {
    let s = game([n(1), n(2), n(3), n(4), flip3(), flip3(), freeze(), n(5), n(6), n(7), n(8)], {
      seats: [ASHA, BEN, CHI, DEV],
      dealer: DEV.id,
    });
    s = hitBy(s, ASHA.id);
    s = play(s, ASHA.id, { type: "target", playerId: BEN.id });
    // Ben drew Flip Three, Freeze, 5: the Flip Three goes first.
    expect(numbersOf(s, BEN.id)).toEqual([2, 5]);
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id, card: { action: "flipThree" } });
    s = play(s, BEN.id, { type: "target", playerId: CHI.id });
    expect(numbersOf(s, CHI.id)).toEqual([3, 6, 7, 8]);
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id, card: { action: "freeze" } });
    s = play(s, BEN.id, { type: "target", playerId: DEV.id });
    expect(status(s, DEV.id)).toBe("frozen");
  });

  it("lets a player who froze themselves with a deferred Freeze still place the next one", () => {
    let s = game([n(1), n(2), n(3), flip3(), freeze(), flip3(), n(9), n(5), n(6), n(7)]);
    s = hitBy(s, ASHA.id);
    s = play(s, ASHA.id, { type: "target", playerId: BEN.id });
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id, card: { action: "freeze" } });
    s = play(s, BEN.id, { type: "target", playerId: BEN.id });
    expect(status(s, BEN.id)).toBe("frozen");
    expect(s.pending).toMatchObject({ kind: "target", by: BEN.id, card: { action: "flipThree" } });
    expect(refusal(s, BEN.id, { type: "target", playerId: BEN.id })).toBe(
      "Choose a player who's still in the round",
    );
    s = play(s, BEN.id, { type: "target", playerId: CHI.id });
    expect(numbersOf(s, CHI.id)).toEqual([3, 5, 6, 7]);
  });

  it("discards a deferred action when nobody is active to take it", () => {
    let s = game([n(1), n(2), n(3), flip3(), freeze(), n(9), n(10)]);
    s = stayBy(stayBy(s, ASHA.id), BEN.id);
    s = hitBy(s, CHI.id);
    // Chi is the only one in: the Flip Three goes on her, its Freeze too (F8).
    expect(status(s, CHI.id)).toBe("frozen");
    expect(s.phase).toBe("summary");
    expect(kinds(s)).toContain("freeze");
  });
});

describe("Second Chance from a dealt card", () => {
  it("is kept by a player without one", () => {
    const s = game([chance(), n(2), n(3)]);
    expect(lineOf(s, ASHA.id)[0]).toMatchObject({ kind: "action", action: "secondChance" });
    expect(kinds(s)).toContain("kept");
  });
});
