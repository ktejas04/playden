import { describe, expect, it } from "vitest";
import { DECK_SIZE } from "../config";
import { createDeck } from "../deck";

describe("the deck (spec section 4)", () => {
  const deck = createDeck();
  const count = (match: (card: (typeof deck)[number]) => boolean) => deck.filter(match).length;

  it("has 94 cards", () => {
    expect(deck).toHaveLength(DECK_SIZE);
    expect(DECK_SIZE).toBe(94);
  });

  it("has 79 numbers: one 0 and n copies of each n from 1 to 12", () => {
    expect(count((c) => c.kind === "number")).toBe(79);
    expect(count((c) => c.kind === "number" && c.value === 0)).toBe(1);
    for (let value = 1; value <= 12; value++) {
      expect(count((c) => c.kind === "number" && c.value === value)).toBe(value);
    }
  });

  it("has one each of +2, +4, +6, +8, +10 and ×2", () => {
    for (const modifier of ["+2", "+4", "+6", "+8", "+10", "x2"]) {
      expect(count((c) => c.kind === "modifier" && c.modifier === modifier)).toBe(1);
    }
    expect(count((c) => c.kind === "modifier")).toBe(6);
  });

  it("has 3 each of Freeze, Flip Three and Second Chance", () => {
    for (const action of ["freeze", "flipThree", "secondChance"]) {
      expect(count((c) => c.kind === "action" && c.action === action)).toBe(3);
    }
    expect(count((c) => c.kind === "action")).toBe(9);
  });

  it("gives every card its own id", () => {
    expect(new Set(deck.map((c) => c.id)).size).toBe(DECK_SIZE);
  });
});
