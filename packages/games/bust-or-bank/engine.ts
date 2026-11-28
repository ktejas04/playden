import {
  type GameDefinition,
  type MoveContext,
  type Seat,
  type Transition,
  type Validation,
  createRng,
  pick,
  shuffle,
} from "@playden/engine";
import { z } from "zod";
import {
  DEFAULT_CONFIG,
  FORCE_NEXT_SECONDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  configSchema,
} from "./config";
import { createDeck } from "./deck";
import { buildView } from "./playerView";
import {
  type Step,
  actorOf,
  closeDecision,
  decisionDeadline,
  endGame,
  hit,
  log,
  nextRound,
  notContinued,
  playFor,
  recipientsFor,
  remainingIds,
  resolveGive,
  resolveTarget,
  run,
  startRound,
  stay,
  targetsFor,
} from "./round";
import { hasSecondChance } from "./scoring";
import type {
  BustOrBankConfig,
  BustOrBankMove,
  BustOrBankState,
  BustOrBankView,
  Card,
  LogEntry,
} from "./types";

const moveSchema: z.ZodType<BustOrBankMove> = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("hit") }),
  z.strictObject({ type: z.literal("stay") }),
  z.strictObject({ type: z.literal("target"), playerId: z.string().min(1).max(64) }),
  z.strictObject({ type: z.literal("give"), playerId: z.string().min(1).max(64) }),
  z.strictObject({ type: z.literal("continue") }),
  z.strictObject({ type: z.literal("startNext") }),
  z.strictObject({ type: z.literal("away"), choice: z.enum(["wait", "play"]) }),
]);

const no = (reason: string): Validation => ({ ok: false, reason });
const OK: Validation = { ok: true };

/** A working copy: the rules change it freely, and the state the engine was given stays as is. */
const draftOf = (state: BustOrBankState): BustOrBankState =>
  JSON.parse(JSON.stringify(state)) as BustOrBankState;

/** The transition, with what happened since `before` as its events. */
function done(before: BustOrBankState, s: BustOrBankState): Transition<BustOrBankState> {
  const fresh: LogEntry[] = s.log.filter((entry) => entry.seq > before.seq);
  return { state: s, events: fresh.map(({ kind, ...data }) => ({ type: kind, data })) };
}

/**
 * A new game. Tests may stack the deck and pick the dealer; otherwise both come from the seed.
 */
export function createGame(
  seats: Seat[],
  config: BustOrBankConfig,
  seed: number,
  now: number,
  stacked: { deck?: Card[]; dealer?: string } = {},
): BustOrBankState {
  let rng = createRng(seed);
  const shuffled = shuffle(rng, createDeck());
  rng = shuffled.rng;
  const ids = seats.map((seat) => seat.id);
  const chosen = pick(rng, ids);
  rng = chosen.rng;
  const dealer = stacked.dealer ?? chosen.value;
  const s: BustOrBankState = {
    config,
    seats: ids,
    players: Object.fromEntries(
      seats.map((seat) => [
        seat.id,
        {
          id: seat.id,
          name: seat.name,
          total: 0,
          line: [],
          duplicateId: null,
          status: "active",
          flip7s: 0,
          busts: 0,
        },
      ]),
    ),
    phase: "round",
    round: 0,
    tiebreak: false,
    dealer,
    deck: stacked.deck ?? shuffled.value,
    discard: [],
    rng,
    turn: null,
    tasks: [],
    pending: null,
    roundEnd: null,
    flip7By: null,
    decisionOpen: false,
    actsFrom: now,
    turnEndsAt: null,
    waitFrom: null,
    hostPrompt: false,
    away: [],
    summary: null,
    continued: {},
    winner: null,
    finalUntil: null,
    log: [],
    seq: 0,
    clock: now,
    resume: false,
  };
  startRound(s, { now, revealMs: 0 }, ids, dealer);
  return s;
}

function validate(
  s: BustOrBankState,
  playerId: string,
  move: BustOrBankMove,
  now: number,
  context?: MoveContext,
): Validation {
  if (s.phase === "over" || s.phase === "final") return no("The game is over");
  const me = s.players[playerId];
  if (!me || me.status === "left") return no("You're not playing this game");

  if (move.type === "away") {
    if (!context?.isHost) return no("Only the host can decide");
    if (s.phase !== "round" || !s.hostPrompt) return no("Nobody needs deciding for right now");
    return OK;
  }
  if (move.type === "continue") {
    if (s.phase !== "summary") return no("The round isn't over yet");
    if (s.continued[playerId] !== undefined) return no("You've already tapped Continue");
    return OK;
  }
  if (move.type === "startNext") {
    if (s.phase !== "summary") return no("The round isn't over yet");
    const tapped = s.continued[playerId];
    if (tapped === undefined) return no("Tap Continue first");
    if (now < tapped + FORCE_NEXT_SECONDS * 1000) return no("Give the others a moment");
    return OK;
  }

  if (s.phase !== "round" || actorOf(s) !== playerId) {
    return no(
      move.type === "hit" || move.type === "stay" ? "It's not your turn" : "It's not your choice",
    );
  }
  const pending = s.pending;
  switch (move.type) {
    case "hit":
    case "stay":
      if (pending) return no("Choose a player first");
      if (now < s.actsFrom) return { ok: false, reason: "Wait for the cards", quiet: true };
      if (move.type === "stay" && me.line.length === 0) {
        return no("You need a card before you can stay");
      }
      return OK;
    case "target":
      if (pending?.kind !== "target") return no("There's nothing to choose");
      if (now < s.actsFrom) return { ok: false, reason: "Wait for the cards", quiet: true };
      if (!targetsFor(s).includes(move.playerId)) {
        return no("Choose a player who's still in the round");
      }
      return OK;
    case "give": {
      if (pending?.kind !== "give") return no("There's nothing to give");
      if (now < s.actsFrom) return { ok: false, reason: "Wait for the cards", quiet: true };
      const to = s.players[move.playerId];
      if (move.playerId === playerId) return no("Give it to someone else");
      if (!to || to.status !== "active") return no("Choose a player who's still in the round");
      if (hasSecondChance(to.line)) return no("They already have a Second Chance");
      if (!recipientsFor(s, playerId).includes(move.playerId)) {
        return no("Choose a player who's still in the round");
      }
      return OK;
    }
  }
}

function apply(
  before: BustOrBankState,
  playerId: string,
  move: BustOrBankMove,
  now: number,
): Transition<BustOrBankState> {
  const s = draftOf(before);
  s.clock = Math.max(s.clock, now);
  const step: Step = { now, revealMs: 0 };
  switch (move.type) {
    case "hit":
      closeDecision(s);
      hit(s, step, playerId);
      run(s, step);
      break;
    case "stay":
      closeDecision(s);
      stay(s, playerId);
      run(s, step);
      break;
    case "target":
    case "give": {
      const pending = s.pending;
      if (!pending) break;
      closeDecision(s);
      s.pending = null;
      if (move.type === "target") resolveTarget(s, playerId, pending.card, move.playerId);
      else resolveGive(s, playerId, pending.card, move.playerId);
      run(s, step);
      break;
    }
    case "continue":
      s.continued[playerId] = now;
      if (notContinued(s).length === 0) nextRound(s, step);
      break;
    case "startNext":
      nextRound(s, step);
      break;
    case "away":
      if (move.choice === "play") playFor(s, step, "host");
      else {
        s.hostPrompt = false;
        s.waitFrom = now;
      }
      break;
  }
  return done(before, s);
}

function onDeadline(before: BustOrBankState, now: number): Transition<BustOrBankState> {
  const deadline = decisionDeadline(before);
  if (deadline === null || now < deadline) return { state: before, events: [] };
  const s = draftOf(before);
  s.clock = Math.max(s.clock, now);
  const step: Step = { now, revealMs: 0 };
  if (s.phase === "final") {
    endGame(s, s.winner);
    return done(before, s);
  }
  if (s.resume) {
    s.resume = false;
    if (s.phase === "summary" && notContinued(s).length === 0) nextRound(s, step);
    else if (s.phase === "round" && !s.decisionOpen) run(s, step);
  } else if (s.turnEndsAt !== null) {
    playFor(s, step, "timer");
  } else {
    s.hostPrompt = true;
  }
  return done(before, s);
}

export function onPresence(
  before: BustOrBankState,
  awayIds: string[],
  now: number,
): Transition<BustOrBankState> {
  const s = draftOf(before);
  s.clock = Math.max(s.clock, now);
  const actor = actorOf(s);
  const wasAway = actor !== null && s.away.includes(actor);
  s.away = [...awayIds];
  const isAway = actor !== null && s.away.includes(actor);
  if (wasAway && !isAway) {
    s.waitFrom = null;
    s.hostPrompt = false;
    s.turnEndsAt = Math.max(now, s.actsFrom) + s.config.turnSeconds * 1000;
  } else if (!wasAway && isAway) {
    s.turnEndsAt = null;
    s.waitFrom = now;
    s.hostPrompt = false;
  }
  if (s.phase === "summary" && notContinued(s).length === 0) {
    nextRound(s, { now, revealMs: 0 });
  }
  return done(before, s);
}

function onPlayerLeft(before: BustOrBankState, playerId: string): Transition<BustOrBankState> {
  const p = before.players[playerId];
  if (!p || p.status === "left" || before.phase === "over") return { state: before, events: [] };
  const s = draftOf(before);
  const leaving = s.players[playerId];
  if (!leaving) return { state: before, events: [] };
  const wasActor = actorOf(s) === playerId;
  leaving.status = "left";
  s.away = s.away.filter((id) => id !== playerId);
  s.continued = Object.fromEntries(Object.entries(s.continued).filter(([id]) => id !== playerId));

  const remaining = remainingIds(s);
  if (remaining.length <= 1) {
    endGame(s, remaining[0] ?? null);
    return done(before, s);
  }
  if (s.phase === "summary" && s.summary) {
    const next = s.summary.nextPlayers.filter((id) => id !== playerId);
    if (s.summary.tiebreakNext && next.length === 1) {
      endGame(s, next[0] ?? null);
      return done(before, s);
    }
    const dealer = s.summary.nextDealer;
    s.summary = {
      ...s.summary,
      nextPlayers: next,
      nextDealer: dealer === playerId ? (s.seats.find((id) => next.includes(id)) ?? null) : dealer,
    };
    s.resume = notContinued(s).length === 0;
    return done(before, s);
  }
  if (wasActor) {
    const pending = s.pending;
    closeDecision(s);
    s.pending = null;
    if (pending) {
      const eligible = pending.kind === "give" ? recipientsFor(s, playerId) : [];
      const chosen = eligible.length > 0 ? pick(s.rng, eligible) : null;
      if (chosen) {
        s.rng = chosen.rng;
        resolveGive(s, playerId, pending.card, chosen.value);
      } else {
        s.discard.push(pending.card);
        log(s, { kind: "discarded", by: playerId, card: pending.card });
      }
    }
    s.resume = true;
  }
  return done(before, s);
}

const standings = (s: BustOrBankState): Record<string, number> =>
  Object.fromEntries(s.seats.map((id) => [id, s.players[id]?.total ?? 0]));

export const bustOrBank: GameDefinition<
  BustOrBankState,
  BustOrBankMove,
  BustOrBankView,
  BustOrBankConfig
> = {
  id: "bust-or-bank",
  name: "Flip 7",
  summary:
    "Hit or stay: bank points before you draw a number twice. First past the target score wins.",
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,

  defaultConfig: DEFAULT_CONFIG,
  configSchema,
  moveSchema,

  setup: (seats, config, seed, now) => createGame(seats, config, seed, now),
  validate,
  apply,
  view: buildView,
  nextDeadline: decisionDeadline,
  onDeadline,
  onPresence,
  onPlayerLeft,
  result: (s) =>
    s.phase === "over"
      ? { scores: standings(s), winners: s.winner === null ? [] : [s.winner] }
      : null,
  standings,
  recordSummary: (s) => ({
    rounds: s.round,
    winner: s.winner,
    flip7s: Object.fromEntries(s.seats.map((id) => [id, s.players[id]?.flip7s ?? 0])),
    busts: Object.fromEntries(s.seats.map((id) => [id, s.players[id]?.busts ?? 0])),
  }),
};
