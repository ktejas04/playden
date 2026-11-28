import { describe, expect, it } from "vitest";
import { hasFlip7, scoreLine, uniqueNumbers } from "../scoring";
import { chance, flip3, freeze, mod, n } from "./cards";

const nums = (...values: number[]) => values.map(n);

describe("scoring: worked examples (spec section 8)", () => {
  it.each([
    ["11, 5, 12, +4", [...nums(11, 5, 12), mod("+4")], 32],
    ["3, 11, 5, 7, 10", nums(3, 11, 5, 7, 10), 36],
    ["3, 11, 5, 7, 10, ×2", [...nums(3, 11, 5, 7, 10), mod("x2")], 72],
    ["3, 11, 5, 7, 10, +10", [...nums(3, 11, 5, 7, 10), mod("+10")], 46],
    ["3, 11, 5, 7, 10, 9, 4 (Flip 7)", nums(3, 11, 5, 7, 10, 9, 4), 64],
    ["26 in numbers, +6, ×2: never 64", [...nums(12, 9, 5), mod("+6"), mod("x2")], 58],
    ["+6 only", [mod("+6")], 6],
    ["×2 only", [mod("x2")], 0],
    ["0, 1, 2, 3, 4, 5, 6 (Flip 7)", nums(0, 1, 2, 3, 4, 5, 6), 36],
  ])("%s scores %i", (_label, line, points) => {
    expect(scoreLine(line, false)).toBe(points);
  });

  it("8, 9, 8 busted, with ×2 and +10 in the line, scores 0", () => {
    expect(scoreLine([...nums(8, 9, 8), mod("x2"), mod("+10")], true)).toBe(0);
  });

  it("doubles numbers only, then adds every +N", () => {
    const line = [...nums(10), mod("x2"), mod("+2"), mod("+4"), mod("+6"), mod("+8"), mod("+10")];
    expect(scoreLine(line, false)).toBe(20 + 30);
  });

  it("gives action cards no points", () => {
    expect(scoreLine([...nums(4), freeze(), flip3(), chance()], false)).toBe(4);
  });
});

describe("Flip 7 counting", () => {
  it("counts the 0 toward a Flip 7", () => {
    expect(hasFlip7(nums(0, 1, 2, 3, 4, 5, 6))).toBe(true);
    expect(uniqueNumbers(nums(0, 1, 2))).toBe(3);
  });

  it("doesn't count modifiers or actions toward a Flip 7", () => {
    const line = [...nums(1, 2, 3, 4, 5, 6), mod("+2"), mod("x2"), chance()];
    expect(hasFlip7(line)).toBe(false);
  });

  it("leaves out the card that busted a line", () => {
    const line = nums(1, 2, 2);
    const dup = line[2]?.id ?? null;
    expect(uniqueNumbers(line, dup)).toBe(2);
  });
});
