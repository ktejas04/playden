import { ACTIONS, COPIES_PER_ACTION, MAX_NUMBER, MODIFIERS } from "./config";
import type { Card } from "./types";

/** How many copies of a number the deck holds: one 0, one 1, two 2s … twelve 12s. */
export const copiesOf = (value: number): number => (value === 0 ? 1 : value);

/** The full 94-card deck, unshuffled. */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (let value = 0; value <= MAX_NUMBER; value++) {
    for (let copy = 0; copy < copiesOf(value); copy++) {
      deck.push({ id: `n${value}-${copy}`, kind: "number", value });
    }
  }
  for (const modifier of MODIFIERS) deck.push({ id: `m-${modifier}`, kind: "modifier", modifier });
  for (const action of ACTIONS) {
    for (let copy = 0; copy < COPIES_PER_ACTION; copy++) {
      deck.push({ id: `a-${action}-${copy}`, kind: "action", action });
    }
  }
  return deck;
}
