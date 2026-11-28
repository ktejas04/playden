import { pick, shuffle } from "@playden/engine";
import {
  AWAY_WAIT_SECONDS,
  DEAL_REVEAL_MS,
  FINAL_SUMMARY_SECONDS,
  FLIP_THREE_REVEAL_MS,
  FLIP_7_COUNT,
  FLIP_THREE_CARDS,
  LOG_SIZE,
  REVEAL_MS,
} from "./config";
import { hasSecondChance, numbersIn, scoreLine, uniqueNumbers } from "./scoring";
import type { Arrival, BustOrBankState, Card, LogEntry, RoundSummary, SummaryRow } from "./types";

/**
 * The round's rules, worked on a draft: every function here changes the draft it's given.
 * The engine hands them a fresh copy of the state for each move, so the state it was given is
 * never touched.
 */

/** What one transition has done so far, for pacing (spec section 13). */
export interface Step {
  now: number;
  /** Milliseconds of reveals so far in this transition. */
  revealMs: number;
}

type Draft = BustOrBankState;
type LogBody = LogEntry extends infer E ? (E extends LogEntry ? Omit<E, "seq"> : never) : never;

export function log(s: Draft, entry: LogBody): void {
  s.seq += 1;
  s.log.push({ ...entry, seq: s.seq } as LogEntry);
  if (s.log.length > LOG_SIZE) s.log.splice(0, s.log.length - LOG_SIZE);
}

const player = (s: Draft, id: string) => {
  const found = s.players[id];
  if (!found) throw new Error(`No player ${id}`);
  return found;
};

export const activeIds = (s: Draft): string[] =>
  s.seats.filter((id) => s.players[id]?.status === "active");

/** Players still in the game (not left), in seat order. */
export const remainingIds = (s: Draft): string[] =>
  s.seats.filter((id) => s.players[id]?.status !== "left");

/** Who an action card may go on: any active player, the drawer included (spec section 7). */
export const targetsFor = (s: Draft): string[] => activeIds(s);

/** Who may take a spare Second Chance: active, not the giver, holding none. */
export const recipientsFor = (s: Draft, by: string): string[] =>
  activeIds(s).filter((id) => id !== by && !hasSecondChance(player(s, id).line));

/** The player the open decision belongs to. */
export function actorOf(s: Draft): string | null {
  if (s.phase !== "round" || !s.decisionOpen) return null;
  return s.pending ? s.pending.by : s.turn;
}

/** The next seat after `from` (clockwise) that matches, possibly `from` itself last. */
function nextSeat(s: Draft, from: string, matches: (id: string) => boolean): string | null {
  const start = s.seats.indexOf(from);
  for (let i = 1; i <= s.seats.length; i++) {
    const id = s.seats[(start + i) % s.seats.length];
    if (id !== undefined && matches(id)) return id;
  }
  return null;
}

/** Takes the top card; an empty deck is refilled from the discard pile (spec section 6.4). */
function draw(s: Draft, step: Step, revealMs: number): Card | null {
  if (s.deck.length === 0) {
    if (s.discard.length === 0) return null;
    const shuffled = shuffle(s.rng, s.discard);
    s.rng = shuffled.rng;
    s.deck = shuffled.value;
    s.discard = [];
    log(s, { kind: "reshuffle", cards: s.deck.length });
  }
  const card = s.deck.shift() ?? null;
  if (card) step.revealMs += revealMs;
  return card;
}

/** Opens the next decision: a pending choice or a turn, with its timer (F7) or wait (F12). */
function openDecision(s: Draft, step: Step): void {
  s.decisionOpen = true;
  s.actsFrom = step.now + step.revealMs;
  s.hostPrompt = false;
  const actor = actorOf(s);
  if (actor !== null && s.away.includes(actor)) {
    s.turnEndsAt = null;
    s.waitFrom = step.now;
  } else {
    s.turnEndsAt = s.actsFrom + s.config.turnSeconds * 1000;
    s.waitFrom = null;
  }
}

export function closeDecision(s: Draft): void {
  s.decisionOpen = false;
  s.turnEndsAt = null;
  s.waitFrom = null;
  s.hostPrompt = false;
}

function discard(s: Draft, card: Card): void {
  s.discard.push(card);
}

/** A card arrives in a player's line. Freeze and Flip Three drawn in a Flip Three wait (F1). */
function receive(s: Draft, id: string, card: Card, arrival: Arrival): "deferred" | null {
  const p = player(s, id);
  log(s, { kind: "draw", to: id, card, via: arrival });
  if (card.kind === "number") {
    if (numbersIn(p.line).includes(card.value)) {
      if (hasSecondChance(p.line)) {
        const saver = p.line.findIndex((c) => c.kind === "action" && c.action === "secondChance");
        const [used] = p.line.splice(saver, 1);
        if (used) discard(s, used);
        discard(s, card);
        log(s, { kind: "saved", player: id, card });
      } else {
        p.line.push(card);
        p.duplicateId = card.id;
        p.status = "busted";
        p.busts += 1;
        log(s, { kind: "bust", player: id, card });
      }
      return null;
    }
    p.line.push(card);
    if (uniqueNumbers(p.line) >= FLIP_7_COUNT) {
      s.roundEnd = "flip7";
      s.flip7By = id;
      p.flip7s += 1;
      log(s, { kind: "flip7", player: id });
    }
    return null;
  }
  if (card.kind === "modifier") {
    p.line.push(card);
    return null;
  }
  if (card.action === "secondChance") {
    if (!hasSecondChance(p.line)) {
      p.line.push(card);
      log(s, { kind: "kept", player: id, card });
    } else {
      offerSecondChance(s, id, card);
    }
    return null;
  }
  if (arrival === "flipThree") return "deferred";
  askTarget(s, id, card);
  return null;
}

/** An action card's target: one choice is made for the player (F8), none discards it. */
function askTarget(s: Draft, by: string, card: Card): void {
  const eligible = targetsFor(s);
  const only = eligible.length === 1 ? eligible[0] : undefined;
  if (eligible.length === 0) {
    discard(s, card);
    log(s, { kind: "discarded", by, card });
  } else if (only !== undefined) {
    resolveTarget(s, by, card, only);
  } else {
    s.pending = { kind: "target", by, card };
  }
}

export function resolveTarget(s: Draft, by: string, card: Card, target: string): void {
  const p = player(s, target);
  p.line.push(card);
  if (card.kind === "action" && card.action === "freeze") {
    p.status = "frozen";
    log(s, { kind: "freeze", by, target, card });
  } else {
    log(s, { kind: "flipThree", by, target, card });
    s.tasks.push({ kind: "flip", target, left: FLIP_THREE_CARDS, deferred: [] });
  }
}

/** A second Second Chance must go to someone without one, or be discarded (spec section 7). */
function offerSecondChance(s: Draft, by: string, card: Card): void {
  const eligible = recipientsFor(s, by);
  const only = eligible.length === 1 ? eligible[0] : undefined;
  if (eligible.length === 0) {
    discard(s, card);
    log(s, { kind: "discarded", by, card });
  } else if (only !== undefined) {
    resolveGive(s, by, card, only);
  } else {
    s.pending = { kind: "give", by, card };
  }
}

export function resolveGive(s: Draft, by: string, card: Card, to: string): void {
  player(s, to).line.push(card);
  log(s, { kind: "give", by, to, card });
}

/** A player takes one card on their turn. */
export function hit(s: Draft, step: Step, id: string): void {
  const card = draw(s, step, REVEAL_MS);
  if (!card) s.roundEnd = "noCards";
  else receive(s, id, card, "hit");
}

export function stay(s: Draft, id: string): void {
  player(s, id).status = "stayed";
  log(s, { kind: "stay", player: id });
}

/**
 * Plays the round on until it needs someone's decision or ends: the deal, Flip Threes and
 * their deferred actions (newest first, F6), then the next turn.
 */
export function run(s: Draft, step: Step): void {
  for (;;) {
    if (s.roundEnd) {
      finishRound(s, step);
      return;
    }
    if (s.pending) {
      openDecision(s, step);
      return;
    }
    const task = s.tasks.at(-1);
    if (!task) {
      const next = nextSeat(s, s.turn ?? s.dealer, (id) => player(s, id).status === "active");
      if (next === null) {
        s.roundEnd = "allOut";
        continue;
      }
      s.turn = next;
      openDecision(s, step);
      return;
    }
    if (task.kind === "deal") {
      const id = task.queue.shift();
      if (id === undefined) {
        s.tasks.pop();
        continue;
      }
      if (player(s, id).status !== "active") continue;
      const card = draw(s, step, DEAL_REVEAL_MS);
      if (!card) s.roundEnd = "noCards";
      else receive(s, id, card, "deal");
      continue;
    }
    if (task.kind === "flip") {
      const target = player(s, task.target);
      if (target.status !== "active" || task.left === 0) {
        s.tasks.pop();
        const keeps = target.status !== "busted" && target.status !== "left";
        if (keeps && task.deferred.length > 0) {
          s.tasks.push({ kind: "deferred", by: task.target, cards: task.deferred });
        } else {
          task.deferred.forEach((card) => discard(s, card));
        }
        continue;
      }
      task.left -= 1;
      const card = draw(s, step, FLIP_THREE_REVEAL_MS);
      if (!card) {
        s.roundEnd = "noCards";
        continue;
      }
      if (receive(s, task.target, card, "flipThree") === "deferred") task.deferred.push(card);
      continue;
    }
    const card = task.cards.shift();
    if (card === undefined) {
      s.tasks.pop();
      continue;
    }
    if (player(s, task.by).status === "left") {
      discard(s, card);
      continue;
    }
    askTarget(s, task.by, card);
  }
}

/** Banks every line, clears the table, and opens the summary or ends the game (section 6.3, 9). */
function finishRound(s: Draft, step: Step): void {
  const reason = s.roundEnd ?? "allOut";
  log(s, { kind: "roundEnd", round: s.round, reason });
  const rows: SummaryRow[] = [];
  for (const id of s.seats) {
    const p = player(s, id);
    if (p.status !== "out" && p.status !== "left") {
      const points = scoreLine(p.line, p.status === "busted");
      p.total += points;
      rows.push({
        id,
        points,
        total: p.total,
        status: p.status,
        line: p.line,
        duplicateId: p.duplicateId,
      });
    }
    s.discard.push(...p.line);
    p.line = [];
    p.duplicateId = null;
  }
  for (const card of s.tasks.flatMap((t) =>
    t.kind === "flip" ? t.deferred : t.kind === "deferred" ? t.cards : [],
  )) {
    discard(s, card);
  }
  if (s.pending) discard(s, s.pending.card);
  s.tasks = [];
  s.pending = null;
  s.turn = null;
  s.roundEnd = null;
  closeDecision(s);

  const remaining = remainingIds(s);
  const best = Math.max(...remaining.map((id) => player(s, id).total));
  const leaders = remaining.filter((id) => player(s, id).total === best);
  const decided = remaining.length <= 1 || (best >= s.config.targetScore && leaders.length === 1);
  const nextPlayers = best >= s.config.targetScore ? leaders : remaining;
  const summary: RoundSummary = {
    round: s.round,
    reason,
    flip7By: s.flip7By,
    rows,
    nextPlayers: decided ? [] : nextPlayers,
    nextDealer: decided ? null : nextSeat(s, s.dealer, (id) => nextPlayers.includes(id)),
    tiebreakNext: !decided && best >= s.config.targetScore,
  };
  s.flip7By = null;
  s.summary = summary;
  s.continued = {};
  if (!decided) {
    s.phase = "summary";
    return;
  }
  // Decided: the last card is revealed and the round's summary shown before the results (F18).
  const last = remaining.length === 1 ? remaining : leaders;
  s.phase = "final";
  s.winner = last.length === 1 ? (last[0] ?? null) : null;
  s.finalUntil = step.now + step.revealMs + FINAL_SUMMARY_SECONDS * 1000;
}

export function endGame(s: Draft, winner: string | null): void {
  s.phase = "over";
  s.winner = winner;
  s.finalUntil = null;
  s.tasks = [];
  s.pending = null;
  closeDecision(s);
}

/** Deals a new round to `players`, starting after the dealer, the dealer last (F3). */
export function startRound(s: Draft, step: Step, players: string[], dealer: string): void {
  s.round += 1;
  s.phase = "round";
  s.dealer = dealer;
  s.tiebreak = players.length < remainingIds(s).length;
  s.summary = null;
  s.continued = {};
  s.turn = null;
  s.pending = null;
  s.roundEnd = null;
  s.flip7By = null;
  for (const id of s.seats) {
    const p = player(s, id);
    if (p.status !== "left") p.status = players.includes(id) ? "active" : "out";
  }
  const start = s.seats.indexOf(dealer);
  const order = s.seats
    .map((_, i) => s.seats[(start + 1 + i) % s.seats.length] as string)
    .filter((id) => players.includes(id));
  s.tasks = [{ kind: "deal", queue: order }];
  log(s, { kind: "roundStart", round: s.round, dealer, tiebreak: s.tiebreak });
  run(s, step);
}

/** The summary's next round, once everyone connected has tapped Continue or someone forces it. */
export function nextRound(s: Draft, step: Step): void {
  const summary = s.summary;
  if (!summary || summary.nextDealer === null) return;
  startRound(s, step, summary.nextPlayers, summary.nextDealer);
}

/** Connected players who still need to tap Continue. */
export const notContinued = (s: Draft): string[] =>
  remainingIds(s).filter((id) => !s.away.includes(id) && s.continued[id] === undefined);

/** One random legal move for the open decision's player (F7, F12): "Play for them". */
export function playFor(s: Draft, step: Step, reason: "timer" | "host"): void {
  const actor = actorOf(s);
  if (actor === null) return;
  log(s, { kind: "auto", player: actor, reason });
  closeDecision(s);
  const pending = s.pending;
  if (pending) {
    s.pending = null;
    const eligible = pending.kind === "target" ? targetsFor(s) : recipientsFor(s, pending.by);
    if (eligible.length === 0) {
      discard(s, pending.card);
      log(s, { kind: "discarded", by: pending.by, card: pending.card });
    } else {
      const chosen = pick(s.rng, eligible);
      s.rng = chosen.rng;
      if (pending.kind === "target") resolveTarget(s, pending.by, pending.card, chosen.value);
      else resolveGive(s, pending.by, pending.card, chosen.value);
    }
  } else if (player(s, actor).line.length === 0) {
    hit(s, step, actor);
  } else {
    const chosen = pick(s.rng, ["hit", "stay"] as const);
    s.rng = chosen.rng;
    if (chosen.value === "hit") hit(s, step, actor);
    else stay(s, actor);
  }
  run(s, step);
}

/** When the open decision's timer or the away wait runs out, or null. */
export function decisionDeadline(s: Draft): number | null {
  if (s.phase === "final") return s.finalUntil;
  if (s.resume) return s.clock;
  if (s.phase !== "round" || !s.decisionOpen) return null;
  if (s.turnEndsAt !== null) return s.turnEndsAt;
  if (s.waitFrom !== null && !s.hostPrompt) return s.waitFrom + AWAY_WAIT_SECONDS * 1000;
  return null;
}
