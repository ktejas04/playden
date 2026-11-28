import { describe, expect, it } from "vitest";
import { AWAY_WAIT_SECONDS, DEFAULT_CONFIG } from "../config";
import { bustOrBank, onPresence } from "../engine";
import type { BustOrBankState } from "../types";
import { chance, flip3, freeze, n } from "./cards";
import {
  ASHA,
  BEN,
  CHI,
  DEV,
  game,
  hitBy,
  kinds,
  lineOf,
  play,
  refusal,
  status,
  stayAll,
} from "./kit";

const TURN_MS = DEFAULT_CONFIG.turnSeconds * 1000;
const AWAY_MS = AWAY_WAIT_SECONDS * 1000;

const deadline = (s: BustOrBankState) => bustOrBank.nextDeadline(s);
const fire = (s: BustOrBankState, at = deadline(s) ?? 0) => bustOrBank.onDeadline(s, at).state;
const away = (s: BustOrBankState, ids: string[], at = s.clock) => onPresence(s, ids, at).state;

describe("the turn timer (F7)", () => {
  it("runs TURN_SECONDS from when the cards have played out", () => {
    const s = game([n(1), n(2), n(3)]);
    expect(deadline(s)).toBe(s.actsFrom + TURN_MS);
  });

  it("makes a random legal move for an online player who runs out of time", () => {
    const s = fire(game([n(1), n(2), n(3)]));
    expect(kinds(s)).toContain("auto");
    expect(s.log.find((e) => e.kind === "auto")).toMatchObject({
      player: ASHA.id,
      reason: "timer",
    });
    expect(s.turn).toBe(BEN.id);
  });

  it("makes the same move from the same seed", () => {
    const s = game([n(1), n(2), n(3)]);
    expect(fire(s)).toEqual(fire(s));
  });

  it("always hits for a player with no cards", () => {
    const s = play(game([freeze(), n(6)]), ASHA.id, { type: "target", playerId: BEN.id });
    expect(lineOf(s, ASHA.id)).toEqual([]);
    const after = fire(s);
    expect(lineOf(after, ASHA.id)).toHaveLength(1);
  });

  it("picks a target or recipient at random among the eligible", () => {
    const s = hitBy(game([n(1), n(2), n(3), freeze()]), ASHA.id);
    const after = fire(s);
    expect(after.pending).toBeNull();
    expect([ASHA.id, BEN.id, CHI.id].filter((id) => status(after, id) === "frozen")).toHaveLength(
      1,
    );
  });

  it("does nothing before the deadline", () => {
    const s = game([n(1), n(2), n(3)]);
    expect(bustOrBank.onDeadline(s, (deadline(s) ?? 0) - 1).state).toBe(s);
  });
});

describe("away players (F12)", () => {
  it("pauses an away player's real choice: the timer stops", () => {
    const s = away(game([n(1), n(2), n(3)]), [ASHA.id]);
    expect(s.turnEndsAt).toBeNull();
    expect(deadline(s)).toBe(s.clock + AWAY_MS);
    expect(bustOrBank.view(s, BEN.id).waiting).toMatchObject({
      player: ASHA.id,
      hostPrompt: false,
    });
  });

  it("still deals an away player their card, and makes single-answer choices for them", () => {
    let s = game([n(1), n(2), n(3)]);
    s = away(s, [CHI.id]);
    s = stayAll(s);
    s = play(play(s, ASHA.id, { type: "continue" }), BEN.id, { type: "continue" });
    expect(s.phase).toBe("round");
    expect(lineOf(s, CHI.id)).toHaveLength(1);
  });

  it("asks the host only after AWAY_WAIT_SECONDS", () => {
    let s = away(game([n(1), n(2), n(3)]), [ASHA.id]);
    expect(refusal(s, BEN.id, { type: "away", choice: "play" }, { host: true })).toBe(
      "Nobody needs deciding for right now",
    );
    s = fire(s);
    expect(s.hostPrompt).toBe(true);
    expect(deadline(s)).toBeNull();
    expect(bustOrBank.view(s, BEN.id).waiting?.hostPrompt).toBe(true);
  });

  it("lets only the host use the away options", () => {
    const s = fire(away(game([n(1), n(2), n(3)]), [ASHA.id]));
    expect(refusal(s, CHI.id, { type: "away", choice: "play" }, { host: false })).toBe(
      "Only the host can decide",
    );
  });

  it("Play for them makes a random legal move from the seed; the next real choice pauses again", () => {
    let s = fire(away(game([n(1), n(2), n(3)]), [ASHA.id]));
    const played = play(s, BEN.id, { type: "away", choice: "play" }, { host: true });
    expect(played).toEqual(play(s, BEN.id, { type: "away", choice: "play" }, { host: true }));
    expect(played.log.find((e) => e.kind === "auto")).toMatchObject({
      player: ASHA.id,
      reason: "host",
    });
    s = played;
    // Ben and Chi stay; Asha's next choice waits again.
    while (s.turn !== ASHA.id && s.phase === "round")
      s = play(s, s.turn ?? BEN.id, { type: "stay" });
    if (s.phase === "round") {
      expect(s.turnEndsAt).toBeNull();
      expect(s.waitFrom).not.toBeNull();
    }
  });

  it("Keep waiting asks again after another AWAY_WAIT_SECONDS", () => {
    let s = fire(away(game([n(1), n(2), n(3)]), [ASHA.id]));
    const at = s.clock + 5_000;
    s = play(s, BEN.id, { type: "away", choice: "wait" }, { host: true, at });
    expect(s.hostPrompt).toBe(false);
    expect(deadline(s)).toBe(at + AWAY_MS);
  });

  it("gives a returning player a fresh TURN_SECONDS", () => {
    let s = away(game([n(1), n(2), n(3)]), [ASHA.id]);
    const back = s.clock + 45_000;
    s = away(s, [], back);
    expect(s.waitFrom).toBeNull();
    expect(deadline(s)).toBe(back + TURN_MS);
  });

  it("waits for an away player's pending target choice too", () => {
    let s = hitBy(game([n(1), n(2), n(3), flip3()]), ASHA.id);
    s = away(s, [ASHA.id]);
    expect(s.pending).toMatchObject({ by: ASHA.id });
    expect(s.turnEndsAt).toBeNull();
  });

  it("doesn't pause for a player who is away on someone else's turn", () => {
    const s = away(game([n(1), n(2), n(3)]), [CHI.id]);
    expect(s.turnEndsAt).not.toBeNull();
  });
});

describe("leaving (spec 10)", () => {
  it("discards a leaving player's pending action and passes the turn", () => {
    let s = hitBy(game([n(1), n(2), n(3), freeze()]), ASHA.id);
    s = bustOrBank.onPlayerLeft(s, ASHA.id).state;
    expect(deadline(s)).toBe(s.clock);
    s = fire(s, s.clock + 50);
    expect(s.pending).toBeNull();
    expect(kinds(s)).toContain("discarded");
    expect(s.turn).toBe(BEN.id);
    expect(deadline(s)).toBe(s.actsFrom + TURN_MS);
  });

  it("gives a leaving player's spare Second Chance to an eligible player", () => {
    let s = game([chance(), n(1), n(2), n(3), chance()], {
      seats: [ASHA, BEN, CHI, DEV],
      dealer: DEV.id,
    });
    s = hitBy(s, ASHA.id);
    expect(s.pending).toMatchObject({ kind: "give" });
    s = bustOrBank.onPlayerLeft(s, ASHA.id).state;
    expect(kinds(s)).toContain("give");
  });

  it("skips a player who left as dealer", () => {
    let s = game([n(1), n(2), n(3)]);
    s = bustOrBank.onPlayerLeft(s, ASHA.id).state;
    s = fire(s, s.clock);
    s = stayAll(s);
    expect(s.summary?.nextDealer).toBe(BEN.id);
  });

  it("scores 0 for a player who leaves mid-round, and keeps their total", () => {
    let s = game([n(9), n(2), n(3)], { seats: [ASHA, BEN, CHI, DEV], dealer: DEV.id });
    s = bustOrBank.onPlayerLeft(s, BEN.id).state;
    expect(status(s, BEN.id)).toBe("left");
    s = stayAll(s);
    expect(s.summary?.rows.some((r) => r.id === BEN.id)).toBe(false);
    expect(bustOrBank.result(s)).toBeNull();
  });

  it("refuses moves from a player who left", () => {
    const s = bustOrBank.onPlayerLeft(game([n(1), n(2), n(3)]), CHI.id).state;
    expect(refusal(s, CHI.id, { type: "hit" })).toBe("You're not playing this game");
  });

  it("starts the next round when the last player yet to Continue leaves", () => {
    let s = stayAll(game([n(1), n(2), n(3)], { seats: [ASHA, BEN, CHI, DEV], dealer: DEV.id }));
    s = play(play(play(s, ASHA.id, { type: "continue" }), BEN.id, { type: "continue" }), CHI.id, {
      type: "continue",
    });
    s = bustOrBank.onPlayerLeft(s, DEV.id).state;
    s = fire(s, s.clock);
    expect(s.phase).toBe("round");
  });
});
