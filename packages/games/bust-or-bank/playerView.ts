import { AWAY_WAIT_SECONDS, FORCE_NEXT_SECONDS } from "./config";
import { actorOf, recipientsFor, targetsFor } from "./round";
import { hasSecondChance, scoreLine, uniqueNumbers } from "./scoring";
import type { BustOrBankState, BustOrBankView } from "./types";

/**
 * Everyone sees the same table (F10): every line and score is public. Only the deck's order
 * stays on the server; the view carries its size.
 */
export function buildView(s: BustOrBankState): BustOrBankView {
  const actor = actorOf(s);
  const pending = s.decisionOpen ? s.pending : null;
  return {
    phase: s.phase,
    round: s.round,
    tiebreak: s.tiebreak,
    targetScore: s.config.targetScore,
    turnSeconds: s.config.turnSeconds,
    seats: s.seats.map((id) => {
      const p = s.players[id];
      if (!p) throw new Error(`No player ${id}`);
      return {
        id,
        name: p.name,
        total: p.total,
        roundPoints: s.phase === "round" ? scoreLine(p.line, p.status === "busted") : 0,
        line: p.line,
        duplicateId: p.duplicateId,
        status: p.status,
        secondChance: hasSecondChance(p.line),
        uniques: uniqueNumbers(p.line, p.duplicateId),
        away: s.away.includes(id),
        flip7s: p.flip7s,
        busts: p.busts,
      };
    }),
    dealer: s.dealer,
    turn: s.decisionOpen && !s.pending ? s.turn : null,
    pending: pending
      ? {
          kind: pending.kind,
          by: pending.by,
          card: pending.card,
          eligible: pending.kind === "target" ? targetsFor(s) : recipientsFor(s, pending.by),
        }
      : null,
    actsFrom: s.actsFrom,
    turnEndsAt: s.turnEndsAt,
    waiting:
      actor !== null && s.waitFrom !== null
        ? {
            player: actor,
            since: s.waitFrom,
            hostPrompt: s.hostPrompt,
            promptAt: s.waitFrom + AWAY_WAIT_SECONDS * 1000,
          }
        : null,
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    summary: s.summary,
    finalUntil: s.finalUntil,
    continued: s.continued,
    forceNextMs: FORCE_NEXT_SECONDS * 1000,
    winner: s.winner,
    log: s.log,
  };
}
