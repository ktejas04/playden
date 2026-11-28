import { FLIP_7_BONUS, FLIP_7_COUNT } from "./config";
import type { Card } from "./types";

const ADD: Record<string, number> = { "+2": 2, "+4": 4, "+6": 6, "+8": 8, "+10": 10 };

/** The number values in a line, leaving out the card that busted it. */
export function numbersIn(line: readonly Card[], duplicateId: string | null = null): number[] {
  return line.flatMap((card) =>
    card.kind === "number" && card.id !== duplicateId ? [card.value] : [],
  );
}

export const uniqueNumbers = (line: readonly Card[], duplicateId: string | null = null): number =>
  new Set(numbersIn(line, duplicateId)).size;

export const hasFlip7 = (line: readonly Card[], duplicateId: string | null = null): boolean =>
  uniqueNumbers(line, duplicateId) >= FLIP_7_COUNT;

export const hasSecondChance = (line: readonly Card[]): boolean =>
  line.some((card) => card.kind === "action" && card.action === "secondChance");

/**
 * A line's points (spec section 8): numbers, doubled by ×2, then the +N modifiers, then 15 for
 * a Flip 7. A bust scores nothing.
 */
export function scoreLine(line: readonly Card[], busted: boolean): number {
  if (busted) return 0;
  const numbers = numbersIn(line).reduce((sum, value) => sum + value, 0);
  const doubled = line.some((card) => card.kind === "modifier" && card.modifier === "x2");
  const added = line.reduce(
    (sum, card) => sum + (card.kind === "modifier" ? (ADD[card.modifier] ?? 0) : 0),
    0,
  );
  return numbers * (doubled ? 2 : 1) + added + (hasFlip7(line) ? FLIP_7_BONUS : 0);
}
