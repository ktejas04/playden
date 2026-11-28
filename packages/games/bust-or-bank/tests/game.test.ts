import { describe, expect, it } from "vitest";
import { FINAL_SUMMARY_SECONDS, REVEAL_MS } from "../config";
import { bustOrBank, onPresence } from "../engine";
import type { BustOrBankState } from "../types";
import { mod, n } from "./cards";
import {
  ASHA,
  BEN,
  CHI,
  continueAll,
  finish,
  game,
  hitBy,
  kinds,
  lineOf,
  play,
  ready,
  refusal,
  stayAll,
  stayBy,
  totalOf,
} from "./kit";

/** Sets totals before a round, as if earlier rounds had been played. */
function withTotals(s: BustOrBankState, totals: Record<string, number>): BustOrBankState {
  const players = { ...s.players };
  for (const [id, total] of Object.entries(totals)) {
    const p = players[id];
    if (p) players[id] = { ...p, total };
  }
  return { ...s, players };
}

describe("round end (spec 6.3)", () => {
  it("banks the lines of players still in when someone Flip 7s", () => {
    let s = game([n(1), n(9), n(3), n(2), n(3), n(4), n(5), n(6), n(7)]);
    s = stayBy(stayBy(hitBy(s, ASHA.id), BEN.id), CHI.id);
    s = hitBy(hitBy(hitBy(hitBy(hitBy(s, ASHA.id), ASHA.id), ASHA.id), ASHA.id), ASHA.id);
    expect(s.phase).toBe("summary");
    expect(totalOf(s, ASHA.id)).toBe(28 + 15);
    expect(totalOf(s, BEN.id)).toBe(9);
    expect(totalOf(s, CHI.id)).toBe(3);
  });

  it("banks players still active when someone else gets a Flip 7", () => {
    let s = game([
      n(1),
      n(9),
      n(10),
      n(2),
      mod("+2"),
      n(3),
      mod("+4"),
      n(4),
      mod("+6"),
      n(5),
      mod("+8"),
      n(6),
      mod("+10"),
      n(7),
    ]);
    s = stayBy(hitBy(hitBy(s, ASHA.id), BEN.id), CHI.id);
    while (s.phase === "round") s = hitBy(s, s.turn ?? ASHA.id);
    expect(s.summary?.flip7By).toBe(ASHA.id);
    expect(s.summary?.rows.find((r) => r.id === BEN.id)).toMatchObject({
      status: "active",
      points: 39,
    });
    expect(totalOf(s, ASHA.id)).toBe(28 + 15);
    expect(totalOf(s, CHI.id)).toBe(10);
  });

  it("puts every card from the round in the discard pile, not back in the deck", () => {
    let s = game([n(1), n(2), n(3), mod("+4")]);
    const deckBefore = s.deck.length;
    s = stayAll(hitBy(s, ASHA.id));
    expect(s.discard).toHaveLength(4);
    expect(s.deck).toHaveLength(deckBefore - 1);
    expect(lineOf(s, ASHA.id)).toEqual([]);
  });

  it("waits on the summary until everyone connected taps Continue", () => {
    let s = stayAll(game([n(1), n(2), n(3)]));
    expect(s.phase).toBe("summary");
    s = play(s, ASHA.id, { type: "continue" });
    expect(refusal(s, ASHA.id, { type: "continue" })).toBe("You've already tapped Continue");
    s = play(s, BEN.id, { type: "continue" });
    expect(s.phase).toBe("summary");
    s = play(s, CHI.id, { type: "continue" });
    expect(s.phase).toBe("round");
    expect(s.round).toBe(2);
  });

  it("doesn't wait for away players' Continue (F13)", () => {
    let s = stayAll(game([n(1), n(2), n(3)]));
    s = onPresence(s, [CHI.id], s.clock).state;
    s = play(play(s, ASHA.id, { type: "continue" }), BEN.id, { type: "continue" });
    expect(s.phase).toBe("round");
  });

  it("lets a player who tapped start the next round after FORCE_NEXT_SECONDS, nobody else", () => {
    let s = stayAll(game([n(1), n(2), n(3)]));
    expect(refusal(s, ASHA.id, { type: "startNext" })).toBe("Tap Continue first");
    s = play(s, ASHA.id, { type: "continue" });
    const tapped = s.continued[ASHA.id] ?? 0;
    expect(refusal(s, ASHA.id, { type: "startNext" }, { at: tapped + 9_999 })).toBe(
      "Give the others a moment",
    );
    expect(refusal(s, BEN.id, { type: "startNext" }, { at: tapped + 10_000 })).toBe(
      "Tap Continue first",
    );
    s = play(s, ASHA.id, { type: "startNext" }, { at: tapped + 10_000 });
    expect(s.phase).toBe("round");
  });
});

describe("running out of cards (spec 6.4)", () => {
  it("reshuffles only the discard pile when the deck is empty; lines stay, busted ones too", () => {
    let s = game([n(5), n(6), n(7), n(9), n(10), n(11), n(12), n(5), n(4), n(9), n(2)], {
      fill: false,
    });
    s = continueAll(stayAll(s));
    expect(s.discard).toHaveLength(3);
    // Round 2, dealer Asha: Ben 9, Chi 10, Asha 11.
    s = hitBy(s, BEN.id);
    s = hitBy(s, CHI.id);
    s = hitBy(s, ASHA.id);
    s = hitBy(s, BEN.id);
    expect(s.players.b?.status).toBe("busted");
    s = hitBy(s, CHI.id);
    expect(s.deck).toHaveLength(0);
    const inLines = s.seats.flatMap((id) => lineOf(s, id).map((c) => c.id));
    s = hitBy(s, ASHA.id);
    expect(kinds(s)).toContain("reshuffle");
    const after = new Set(s.seats.flatMap((id) => lineOf(s, id).map((c) => c.id)));
    for (const id of inLines) expect(after.has(id)).toBe(true);
    expect(s.deck.length + 1).toBe(3);
  });

  it("ends the round when the deck and discard pile are both empty, banking active players (F9)", () => {
    let s = game([n(1), n(2), n(3), n(4)], { fill: false });
    s = hitBy(s, ASHA.id);
    expect(s.deck).toHaveLength(0);
    s = hitBy(s, BEN.id);
    expect(s.phase).toBe("summary");
    expect(s.summary?.reason).toBe("noCards");
    expect(totalOf(s, ASHA.id)).toBe(5);
    expect(totalOf(s, BEN.id)).toBe(2);
  });
});

describe("game end and winning (spec 9)", () => {
  it("ends at the end of the round where a total reaches the target, not mid-round", () => {
    let s = withTotals(game([n(9), n(1), n(2), n(3)]), { a: 195 });
    s = stayBy(s, ASHA.id);
    expect(s.phase).toBe("round");
    s = stayAll(s);
    expect(s.phase).toBe("final");
    s = finish(s);
    expect(s.phase).toBe("over");
    expect(bustOrBank.result(s)).toEqual({ scores: { a: 204, b: 1, c: 2 }, winners: ["a"] });
  });

  it("shows the deciding round before the results: the last card, then its summary (F18)", () => {
    // Asha and Ben stay; Chi's hit draws a second 2, a bust that ends the round.
    let s = withTotals(game([n(9), n(1), n(2), n(2)]), { a: 195 });
    s = stayBy(s, ASHA.id);
    s = stayBy(s, BEN.id);
    const at = ready(s);
    s = play(s, CHI.id, { type: "hit" }, { at });
    // Chi's bust must still be revealed, then the summary shows with the winner named.
    expect(s.phase).toBe("final");
    expect(s.winner).toBe("a");
    expect(s.summary?.round).toBe(1);
    expect(bustOrBank.result(s)).toBeNull();
    expect(s.finalUntil).toBe(at + REVEAL_MS + FINAL_SUMMARY_SECONDS * 1000);
    expect(bustOrBank.nextDeadline(s)).toBe(s.finalUntil);
    expect(bustOrBank.onDeadline(s, (s.finalUntil ?? 0) - 1).state.phase).toBe("final");
    expect(refusal(s, CHI.id, { type: "hit" })).toBeTruthy();
    s = finish(s);
    expect(bustOrBank.result(s)?.winners).toEqual(["a"]);
  });

  it("lets a player who passes the leader in the same round win (205 vs 214)", () => {
    let s = withTotals(game([n(11), n(1), n(2), n(10), n(12)]), { a: 194, c: 190 });
    s = stayBy(s, ASHA.id);
    expect(totalOf(s, ASHA.id)).toBe(194);
    s = stayBy(s, BEN.id);
    s = hitBy(s, CHI.id);
    s = hitBy(s, CHI.id);
    s = stayBy(s, CHI.id);
    expect(totalOf(s, ASHA.id)).toBe(205);
    expect(totalOf(s, CHI.id)).toBe(214);
    expect(bustOrBank.result(finish(s))?.winners).toEqual(["c"]);
  });

  it("plays a tiebreak round with only the tied players, repeated until one leads (F4)", () => {
    let s = withTotals(game([n(5), n(1), n(5), n(3), n(3), n(9), n(2)]), {
      a: 200,
      c: 200,
    });
    s = stayAll(s);
    expect(s.phase).toBe("summary");
    expect(s.summary?.tiebreakNext).toBe(true);
    expect(s.summary?.nextPlayers).toEqual(["a", "c"]);
    s = continueAll(s);
    expect(s.tiebreak).toBe(true);
    expect(s.players.b?.status).toBe("out");
    // Tied again: another tiebreak.
    s = stayAll(s);
    expect(s.summary?.tiebreakNext).toBe(true);
    s = continueAll(s);
    s = finish(stayAll(s));
    expect(s.phase).toBe("over");
    expect(bustOrBank.result(s)?.winners).toEqual(["a"]);
    expect(totalOf(s, BEN.id)).toBe(1);
  });

  it("doesn't let a player who left win", () => {
    let s = withTotals(game([n(1), n(2), n(3)]), { a: 300 });
    s = bustOrBank.onPlayerLeft(s, ASHA.id).state;
    s = stayAll(bustOrBank.onDeadline(s, s.clock).state);
    expect(s.phase).toBe("summary");
    expect(s.summary?.rows.map((r) => r.id)).toEqual(["b", "c"]);
  });

  it("ends at once with the last seated player as winner", () => {
    let s = game([n(1), n(2), n(3)]);
    s = bustOrBank.onPlayerLeft(s, ASHA.id).state;
    s = bustOrBank.onPlayerLeft(s, BEN.id).state;
    expect(bustOrBank.result(s)?.winners).toEqual(["c"]);
  });

  it("keeps a record of rounds, Flip 7s and busts", () => {
    let s = withTotals(game([n(9), n(1), n(1), n(1)]), { a: 195 });
    s = hitBy(s, ASHA.id);
    s = finish(stayAll(s));
    expect(bustOrBank.recordSummary?.(s)).toEqual({
      rounds: 1,
      winner: "a",
      flip7s: { a: 0, b: 0, c: 0 },
      busts: { a: 0, b: 0, c: 0 },
    });
  });
});
