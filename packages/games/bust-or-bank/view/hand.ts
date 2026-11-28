import type { BustOrBankView, Card } from "../types";

const resolvedAction = (card: Card) =>
  card.kind === "action" && (card.action === "freeze" || card.action === "flipThree");

/**
 * The cards a player is holding, as the screens show them: numbers, bonus cards and a Second
 * Chance stay; Freeze and Flip Three only pass through, so they show while their drawer is
 * choosing a target and are gone once played (the engine still keeps them in the line until
 * the round's discard).
 */
export function heldCards(
  seatId: string,
  line: readonly Card[],
  pending: BustOrBankView["pending"],
): Card[] {
  const held = line.filter((card) => !resolvedAction(card));
  if (pending?.by === seatId && !held.some((card) => card.id === pending.card.id)) {
    held.push(pending.card);
  }
  return held;
}
