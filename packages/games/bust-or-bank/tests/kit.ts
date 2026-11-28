import type { MoveContext, Seat } from "@playden/engine";
import { DEFAULT_CONFIG } from "../config";
import { bustOrBank, createGame } from "../engine";
import type { BustOrBankConfig, BustOrBankMove, BustOrBankState, Card } from "../types";
import { mod } from "./cards";

export const NOW = 1_000_000;
export const ASHA = { id: "a", name: "Asha" };
export const BEN = { id: "b", name: "Ben" };
export const CHI = { id: "c", name: "Chi" };
export const DEV = { id: "d", name: "Dev" };
export const THREE: Seat[] = [ASHA, BEN, CHI];

/** +2s after the stacked cards: they never bust, end a round or need a choice. */
const filler = (): Card[] => Array.from({ length: 150 }, () => mod("+2"));

/**
 * A game whose deck starts with `cards`. The dealer defaults to the last seat, so the deal and
 * the turns go in seat order from the first seat.
 */
export function game(
  cards: Card[],
  options: {
    seats?: Seat[];
    dealer?: string;
    config?: Partial<BustOrBankConfig>;
    fill?: boolean;
  } = {},
): BustOrBankState {
  const seats = options.seats ?? THREE;
  return createGame(seats, { ...DEFAULT_CONFIG, ...options.config }, 1, NOW, {
    deck: options.fill === false ? cards : [...cards, ...filler()],
    dealer: options.dealer ?? seats[seats.length - 1]?.id,
  });
}

/** When a move may next be made: after the revealed cards have played out. */
export const ready = (s: BustOrBankState): number => Math.max(s.actsFrom, s.clock);

/** Plays a move that must be allowed, at the first moment it may be made. */
export function play(
  s: BustOrBankState,
  playerId: string,
  move: BustOrBankMove,
  options: { at?: number; host?: boolean } = {},
): BustOrBankState {
  const at = options.at ?? ready(s);
  const context: MoveContext = { isHost: options.host ?? false };
  const verdict = bustOrBank.validate(s, playerId, move, at, context);
  if (!verdict.ok) throw new Error(`${playerId} ${move.type} refused: ${verdict.reason}`);
  return bustOrBank.apply(s, playerId, move, at, context).state;
}

/** The reason a move is refused (throws if it's allowed). */
export function refusal(
  s: BustOrBankState,
  playerId: string,
  move: BustOrBankMove,
  options: { at?: number; host?: boolean } = {},
): string {
  const verdict = bustOrBank.validate(s, playerId, move, options.at ?? ready(s), {
    isHost: options.host ?? false,
  });
  if (verdict.ok) throw new Error(`${playerId} ${move.type} was allowed`);
  return verdict.reason;
}

export const hitBy = (s: BustOrBankState, id: string) => play(s, id, { type: "hit" });
export const stayBy = (s: BustOrBankState, id: string) => play(s, id, { type: "stay" });

export const status = (s: BustOrBankState, id: string) => s.players[id]?.status;
export const lineOf = (s: BustOrBankState, id: string) => s.players[id]?.line ?? [];
export const numbersOf = (s: BustOrBankState, id: string) =>
  lineOf(s, id).flatMap((c) => (c.kind === "number" ? [c.value] : []));
export const totalOf = (s: BustOrBankState, id: string) => s.players[id]?.total ?? 0;
export const kinds = (s: BustOrBankState) => s.log.map((entry) => entry.kind);

/** Everyone still in stays, in turn, until the round ends. */
export function stayAll(s: BustOrBankState): BustOrBankState {
  let state = s;
  for (let i = 0; i < 40 && state.phase === "round"; i++) {
    const turn = state.decisionOpen && !state.pending ? state.turn : null;
    if (turn === null) throw new Error("No turn to stay on");
    state = stayBy(state, turn);
  }
  return state;
}

/** Everyone taps Continue on the round summary. */
export function continueAll(s: BustOrBankState): BustOrBankState {
  let state = s;
  for (const id of state.seats) {
    if (state.phase !== "summary") break;
    if (state.players[id]?.status !== "left" && state.continued[id] === undefined) {
      state = play(state, id, { type: "continue" });
    }
  }
  return state;
}

/** The final summary's wait (F18): fires its deadline, so the game is over. */
export function finish(s: BustOrBankState): BustOrBankState {
  if (s.phase !== "final" || s.finalUntil === null) return s;
  return bustOrBank.onDeadline(s, s.finalUntil).state;
}
