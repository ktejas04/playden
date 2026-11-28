import type { Rng } from "@playden/engine";

/** Host settings (spec section 15). */
export interface BustOrBankConfig {
  targetScore: number;
  turnSeconds: number;
}

export type ModifierKind = "+2" | "+4" | "+6" | "+8" | "+10" | "x2";
export type ActionKind = "freeze" | "flipThree" | "secondChance";

/** One of the 94 cards; ids are stable ("n12-7", "m-x2", "a-freeze-2"). */
export type Card =
  | { id: string; kind: "number"; value: number }
  | { id: string; kind: "modifier"; modifier: ModifierKind }
  | { id: string; kind: "action"; action: ActionKind };

/**
 * In a round: `active` until they stay, bust or are frozen. `out` sits out a tiebreak round;
 * `left` is gone for good (left the game or banned).
 */
export type PlayerStatus = "active" | "stayed" | "busted" | "frozen" | "out" | "left";

export interface PlayerState {
  id: string;
  name: string;
  total: number;
  /** Cards face up in front of the player this round, in the order they came. */
  line: Card[];
  /** The number card that busted them, kept in the line until the round ends. */
  duplicateId: string | null;
  status: PlayerStatus;
  flip7s: number;
  busts: number;
}

/** A choice the game is waiting for, besides a turn's Hit or Stay. */
export type Pending =
  { kind: "target"; by: string; card: Card } | { kind: "give"; by: string; card: Card };

/** Work left in the current round, newest on top (a Flip Three inside a deal, and so on). */
export type Task =
  | { kind: "deal"; queue: string[] }
  | { kind: "flip"; target: string; left: number; deferred: Card[] }
  | { kind: "deferred"; by: string; cards: Card[] };

/** What happened, newest last; screens animate entries they haven't seen yet. */
/** How a card arrived: dealt, drawn on a turn, or one of a Flip Three's three. */
export type Arrival = "deal" | "hit" | "flipThree";

export type LogEntry = { seq: number } & (
  | { kind: "roundStart"; round: number; dealer: string; tiebreak: boolean }
  | { kind: "draw"; to: string; card: Card; via: Arrival }
  | { kind: "reshuffle"; cards: number }
  | { kind: "bust"; player: string; card: Card }
  | { kind: "saved"; player: string; card: Card }
  | { kind: "kept"; player: string; card: Card }
  | { kind: "stay"; player: string }
  | { kind: "freeze"; by: string; target: string; card: Card }
  | { kind: "flipThree"; by: string; target: string; card: Card }
  | { kind: "give"; by: string; to: string; card: Card }
  | { kind: "discarded"; by: string; card: Card }
  | { kind: "flip7"; player: string }
  | { kind: "auto"; player: string; reason: "timer" | "host" }
  | { kind: "roundEnd"; round: number; reason: RoundEndReason }
);

export type RoundEndReason = "flip7" | "allOut" | "noCards";

export interface SummaryRow {
  id: string;
  points: number;
  total: number;
  status: PlayerStatus;
  line: Card[];
  duplicateId: string | null;
}

export interface RoundSummary {
  round: number;
  reason: RoundEndReason;
  flip7By: string | null;
  rows: SummaryRow[];
  /** Who plays the next round: everyone, or the tied leaders in a tiebreak. */
  nextPlayers: string[];
  nextDealer: string | null;
  tiebreakNext: boolean;
}

export interface BustOrBankState {
  config: BustOrBankConfig;
  /** Seat order, clockwise; ids stay even after a player leaves. */
  seats: string[];
  players: Record<string, PlayerState>;
  /** `final`: the round that decided the game, shown before the results (F18). */
  phase: "round" | "summary" | "final" | "over";
  round: number;
  tiebreak: boolean;
  dealer: string;
  deck: Card[];
  discard: Card[];
  rng: Rng;
  /** The player whose Hit or Stay it is, or whose turn it last was. Null during the deal. */
  turn: string | null;
  tasks: Task[];
  pending: Pending | null;
  roundEnd: RoundEndReason | null;
  flip7By: string | null;
  /** A decision (a turn or a pending choice) is open and waiting for its player. */
  decisionOpen: boolean;
  /** Moves count from here, once the cards just revealed have played out. */
  actsFrom: number;
  /** The open decision's timer, while its player is online (F7). */
  turnEndsAt: number | null;
  /** Since when the game has waited for an away player's decision (F12). */
  waitFrom: number | null;
  /** The host is being asked to Keep waiting or Play for them. */
  hostPrompt: boolean;
  away: string[];
  summary: RoundSummary | null;
  /** Round summary: who tapped Continue, and when. */
  continued: Record<string, number>;
  winner: string | null;
  /** In the final phase: when the game ends and the results show (F18). */
  finalUntil: number | null;
  log: LogEntry[];
  seq: number;
  /** The latest server time the game has been told. */
  clock: number;
  /**
   * Someone left (which comes with no time): the game asks to be woken at once and carries
   * on from there with the real time, so the next player's timer is never cut short.
   */
  resume: boolean;
}

export type BustOrBankMove =
  | { type: "hit" }
  | { type: "stay" }
  | { type: "target"; playerId: string }
  | { type: "give"; playerId: string }
  | { type: "continue" }
  | { type: "startNext" }
  | { type: "away"; choice: "wait" | "play" };

export interface SeatView {
  id: string;
  name: string;
  total: number;
  /** This round's points so far (0 once busted). */
  roundPoints: number;
  line: Card[];
  duplicateId: string | null;
  status: PlayerStatus;
  secondChance: boolean;
  /** Different numbers in the line, toward a Flip 7. */
  uniques: number;
  away: boolean;
  flip7s: number;
  busts: number;
}

export interface BustOrBankView {
  phase: BustOrBankState["phase"];
  round: number;
  tiebreak: boolean;
  targetScore: number;
  turnSeconds: number;
  seats: SeatView[];
  dealer: string;
  /** Whose Hit or Stay it is, when that's the open decision. */
  turn: string | null;
  pending: { kind: Pending["kind"]; by: string; card: Card; eligible: string[] } | null;
  actsFrom: number;
  turnEndsAt: number | null;
  /** The game is waiting for an away player. */
  waiting: { player: string; since: number; hostPrompt: boolean; promptAt: number } | null;
  deckCount: number;
  discardCount: number;
  summary: RoundSummary | null;
  continued: Record<string, number>;
  forceNextMs: number;
  winner: string | null;
  /** In the final phase: when the results show (F18). */
  finalUntil: number | null;
  log: LogEntry[];
}
