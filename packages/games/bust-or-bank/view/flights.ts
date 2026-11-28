import { DEAL_REVEAL_MS, FLIP_THREE_REVEAL_MS, REVEAL_MS } from "../config";
import type { Card, LogEntry } from "../types";

/** Where a flight starts or lands. `centre` is the reveal spot in the middle of the table. */
export type Spot =
  { kind: "deck" } | { kind: "centre" } | { kind: "seat"; id: string } | { kind: "discard" };

/** How a revealed card ends: a plain arrival, a bust, saved by a Second Chance, or a Flip 7. */
export type RevealTone = "bust" | "saved" | "flip7" | null;

/** A card travelling across the table (D65), or a card revealed in the middle first (F17). */
export interface Flight {
  key: string;
  card: Card | null;
  from: Spot;
  /** Where it goes; null when it stays face up in the middle while its drawer picks a target. */
  to: Spot | null;
  /** Milliseconds after the batch starts, so cards go one after another. */
  delay: number;
  /** A revealed card's whole time on screen (flip, hold, fly) in ms; 0 for a plain flight. */
  reveal: number;
  tone: RevealTone;
  /** Who drew it, for the caption under a revealed card. */
  by: string | null;
}

/** How a reveal's time splits: turn the card over, hold it for everyone to read, fly it off. */
export function revealPhases(ms: number): { flip: number; hold: number; fly: number } {
  const flip = Math.round(ms * 0.24);
  const fly = Math.round(ms * 0.24);
  return { flip, hold: ms - flip - fly, fly };
}

/** The log entry that settles where a drawn card goes, if it's in this batch. */
function fateOf(entries: readonly LogEntry[], from: number, card: Card) {
  for (let i = from; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || entry.kind === "draw" || entry.kind === "roundStart") return null;
    if ("card" in entry && entry.card.id === card.id) return entry;
  }
  return null;
}

/** A Flip 7 made by this draw: the entries straight after it, before the next card. */
function madeFlip7(entries: readonly LogEntry[], from: number, player: string): boolean {
  for (let i = from; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry || entry.kind === "draw") return false;
    if (entry.kind === "flip7" && entry.player === player) return true;
  }
  return false;
}

/**
 * The flights for log entries newer than `lastSeq`, paced as the server paced them (section 13).
 * The deal: small cards straight to the seats, `DEAL_REVEAL_MS` apart. A card drawn on a turn or
 * in a Flip Three: turned over in the middle, held, then flown to where it ends up (F17); a
 * Freeze or Flip Three still waiting for its target (`pendingId`) stays in the middle. A card
 * that waited there flies from the middle once it's played.
 */
export function flightsSince(
  log: readonly LogEntry[],
  lastSeq: number,
  pendingId: string | null = null,
): Flight[] {
  const fresh = log.filter((entry) => entry.seq > lastSeq);
  const lastDraw = fresh.map((entry) => entry.kind).lastIndexOf("draw");
  const settled = new Set<number>();
  const flights: Flight[] = [];
  let at = 0;
  fresh.forEach((entry, i) => {
    const key = String(entry.seq);
    if (entry.kind === "draw" && entry.via === "deal") {
      flights.push({
        key,
        card: entry.card,
        from: { kind: "deck" },
        to: { kind: "seat", id: entry.to },
        delay: at,
        reveal: 0,
        tone: null,
        by: entry.to,
      });
      at += DEAL_REVEAL_MS;
      return;
    }
    if (entry.kind === "draw") {
      const ms = entry.via === "flipThree" ? FLIP_THREE_REVEAL_MS : REVEAL_MS;
      const fate = fateOf(fresh, i + 1, entry.card);
      if (fate) settled.add(fate.seq);
      let to: Spot | null = { kind: "seat", id: entry.to };
      let tone: RevealTone = madeFlip7(fresh, i + 1, entry.to) ? "flip7" : null;
      if (fate?.kind === "bust") tone = "bust";
      else if (fate?.kind === "saved") {
        tone = "saved";
        to = { kind: "discard" };
      } else if (fate?.kind === "discarded") to = { kind: "discard" };
      else if (fate?.kind === "freeze" || fate?.kind === "flipThree") {
        to = { kind: "seat", id: fate.target };
      } else if (fate?.kind === "give") to = { kind: "seat", id: fate.to };
      // Waiting for a target: it stays in the middle, unless more cards are still to come.
      else if (entry.card.id === pendingId && i === lastDraw) to = null;
      flights.push({
        key,
        card: entry.card,
        from: { kind: "deck" },
        to,
        delay: at,
        reveal: ms,
        tone,
        by: entry.to,
      });
      at += ms;
      return;
    }
    if (settled.has(entry.seq)) return;
    // A card that waited in the middle, now played.
    if (entry.kind === "freeze" || entry.kind === "flipThree" || entry.kind === "give") {
      const id = entry.kind === "give" ? entry.to : entry.target;
      flights.push({
        key,
        card: entry.card,
        from: { kind: "centre" },
        to: { kind: "seat", id },
        delay: at,
        reveal: 0,
        tone: null,
        by: entry.by,
      });
    } else if (entry.kind === "discarded") {
      flights.push({
        key,
        card: entry.card,
        from: { kind: "centre" },
        to: { kind: "discard" },
        delay: at,
        reveal: 0,
        tone: null,
        by: entry.by,
      });
    } else if (entry.kind === "saved") {
      flights.push({
        key,
        card: entry.card,
        from: { kind: "seat", id: entry.player },
        to: { kind: "discard" },
        delay: at,
        reveal: 0,
        tone: null,
        by: entry.player,
      });
    }
  });
  return flights;
}

/** The newest log entry's number, or 0. */
export const lastSeqOf = (log: readonly LogEntry[]): number => log.at(-1)?.seq ?? 0;
