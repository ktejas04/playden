import type { Card, LogEntry, PlayerStatus, SeatView } from "../types";

export function cardLabel(card: Card): string {
  if (card.kind === "number") return String(card.value);
  if (card.kind === "modifier") return card.modifier === "x2" ? "×2" : card.modifier;
  return { freeze: "Freeze", flipThree: "Flip Three", secondChance: "Second Chance" }[card.action];
}

export function statusLabel(status: PlayerStatus): string | null {
  switch (status) {
    case "stayed":
      return "Stayed";
    case "frozen":
      return "Frozen";
    case "busted":
      return "Bust";
    case "out":
      return "Sitting out";
    case "left":
      return "Left";
    case "active":
      return null;
  }
}

/** One line for the middle of the table about what just happened. */
export function eventText(entry: LogEntry, nameOf: (id: string) => string): string | null {
  switch (entry.kind) {
    case "roundStart":
      return entry.tiebreak
        ? `Tiebreak round · ${nameOf(entry.dealer)} deals`
        : `Round ${entry.round} · ${nameOf(entry.dealer)} deals`;
    case "draw":
      return `${nameOf(entry.to)} drew ${cardLabel(entry.card)}`;
    case "reshuffle":
      return "The deck ran out: discards shuffled in";
    case "bust":
      return `${nameOf(entry.player)} busted on a ${cardLabel(entry.card)}`;
    case "saved":
      return `${nameOf(entry.player)} was saved by a Second Chance`;
    case "kept":
      return `${nameOf(entry.player)} keeps a Second Chance`;
    case "stay":
      return `${nameOf(entry.player)} stayed`;
    case "freeze":
      return entry.by === entry.target
        ? `${nameOf(entry.by)} froze themselves`
        : `${nameOf(entry.by)} froze ${nameOf(entry.target)}`;
    case "flipThree":
      return entry.by === entry.target
        ? `${nameOf(entry.by)} flips three`
        : `${nameOf(entry.by)} made ${nameOf(entry.target)} flip three`;
    case "give":
      return `${nameOf(entry.by)} gave a Second Chance to ${nameOf(entry.to)}`;
    case "discarded":
      return `${cardLabel(entry.card)} discarded: nobody to take it`;
    case "flip7":
      return `${nameOf(entry.player)} got a Flip 7! +15`;
    case "auto":
      return entry.reason === "timer"
        ? `Time's up: played for ${nameOf(entry.player)}`
        : `The host played for ${nameOf(entry.player)}`;
    case "roundEnd":
      return `Round ${entry.round} over`;
  }
}

/** "1:05", or "0:42". */
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export type ChipTone = "risk" | "banked" | "bust";

/**
 * This round's points beside a seat's banked total (F14): amber while they can still be lost,
 * green once banked, red on a bust. Null when there's nothing to show.
 */
export function roundChip(seat: Pick<SeatView, "status" | "roundPoints">): {
  text: string;
  tone: ChipTone;
} | null {
  switch (seat.status) {
    case "busted":
      return { text: "Bust", tone: "bust" };
    case "stayed":
    case "frozen":
      return { text: `+${seat.roundPoints}`, tone: "banked" };
    case "active":
      return seat.roundPoints > 0 ? { text: `+${seat.roundPoints}`, tone: "risk" } : null;
    case "out":
    case "left":
      return null;
  }
}
