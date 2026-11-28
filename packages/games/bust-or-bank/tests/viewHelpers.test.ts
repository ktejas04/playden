import { settingProblems } from "@playden/ui/lib/settingFields";
import { describe, expect, it } from "vitest";
import {
  DEAL_REVEAL_MS,
  DEFAULT_CONFIG,
  FLIP_THREE_REVEAL_MS,
  REVEAL_MS,
  configSchema,
} from "../config";
import { flightsSince, lastSeqOf, revealPhases } from "../view/flights";
import { cardLabel, clock, eventText, roundChip, statusLabel } from "../view/labels";
import {
  RAIL_RADIUS,
  handColumns,
  placeSeats,
  stackWidth,
  seatSize,
  stackPoint,
} from "../view/layout";
import { heldCards } from "../view/hand";
import { asRoundEnded } from "../view/roundEnd";
import { buildView } from "../playerView";
import { BUST_OR_BANK_SETTINGS } from "../view/settings";
import { chance, flip3, freeze, mod, n } from "./cards";
import { ASHA, BEN, CHI, game, hitBy, play, stayBy } from "./kit";

describe("Flip 7 settings", () => {
  it("match the config schema and defaults exactly", () => {
    expect(settingProblems(BUST_OR_BANK_SETTINGS, DEFAULT_CONFIG, configSchema)).toEqual([]);
  });
});

describe("seats around the table (F15)", () => {
  const ids = ["a", "b", "c", "d"];

  it("centres every seat exactly on the rail, whatever the count", () => {
    for (const count of [3, 4, 6, 8, 10, 12, 18]) {
      const placed = placeSeats(
        Array.from({ length: count }, (_, i) => `p${i}`),
        "p0",
      );
      for (const p of placed) expect(Math.hypot(p.x - 50, p.y - 50)).toBeCloseTo(RAIL_RADIUS, 1);
    }
  });

  it("puts the viewer at the bottom middle", () => {
    const mine = placeSeats(ids, "c").find((p) => p.id === "c");
    expect(mine).toMatchObject({ x: 50, y: 50 + RAIL_RADIUS });
  });

  it("puts seat 1 at the bottom for spectators", () => {
    expect(placeSeats(ids, "spectator")[0]).toMatchObject({ x: 50, y: 50 + RAIL_RADIUS });
  });

  it("goes clockwise in seat order from the viewer: next seat on the left", () => {
    const placed = placeSeats(ids, "a");
    expect(placed[1]?.x).toBeLessThan(50);
    expect(placed[2]?.y).toBeLessThan(50);
    expect(placed[3]?.x).toBeGreaterThan(50);
  });

  it("puts every stack between its token and the middle", () => {
    for (const p of placeSeats(["a", "b", "c", "d", "e", "f", "g"], "a")) {
      expect(Math.abs(p.stackX - 50)).toBeLessThanOrEqual(Math.abs(p.x - 50));
      expect(Math.abs(p.stackY - 50)).toBeLessThanOrEqual(Math.abs(p.y - 50));
    }
  });

  it("keeps the top seat's cards further in than the bottom seat's, clear of its name plate", () => {
    const [bottom, , top] = placeSeats(["a", "b", "c", "d"], "a");
    expect(50 - (top?.stackY ?? 0)).toBeLessThan((bottom?.stackY ?? 0) - 50);
  });

  it("keeps all 18 seats inside the table", () => {
    const placed = placeSeats(
      Array.from({ length: 18 }, (_, i) => `p${i}`),
      "p0",
    );
    for (const p of placed) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(100);
    }
  });

  it("sizes tokens by each seat's share of the rail, so a crowded table steps down", () => {
    expect(seatSize(560, 4)).toBe("lg");
    expect(seatSize(560, 12)).toBe("md");
    expect(seatSize(420, 12)).toBe("sm");
    expect(seatSize(560, 18)).toBe("sm");
  });
});

describe("card flights (D65)", () => {
  it("flies each dealt card from the deck to its seat, one after another", () => {
    const s = game([n(1), n(2), n(3)]);
    const flights = flightsSince(s.log, 0);
    expect(flights.map((f) => f.to)).toEqual([
      { kind: "seat", id: "a" },
      { kind: "seat", id: "b" },
      { kind: "seat", id: "c" },
    ]);
    expect(flights.map((f) => f.delay)).toEqual([0, DEAL_REVEAL_MS, 2 * DEAL_REVEAL_MS]);
  });

  it("flies only what's new since the last entry seen", () => {
    const dealt = game([n(1), n(2), n(3), n(4)]);
    const after = hitBy(dealt, ASHA.id);
    const flights = flightsSince(after.log, lastSeqOf(dealt.log));
    expect(flights).toHaveLength(1);
    expect(flights[0]).toMatchObject({ card: { value: 4 }, delay: 0 });
  });

  it("reveals a hit in the middle, then flies it to the drawer (F17)", () => {
    const dealt = game([n(1), n(2), n(3), n(4)]);
    const [flight] = flightsSince(hitBy(dealt, ASHA.id).log, lastSeqOf(dealt.log));
    expect(flight).toMatchObject({
      reveal: REVEAL_MS,
      from: { kind: "deck" },
      to: { kind: "seat", id: ASHA.id },
      tone: null,
      by: ASHA.id,
    });
  });

  it("deals without a reveal", () => {
    expect(flightsSince(game([n(1), n(2), n(3)]).log, 0).every((f) => f.reveal === 0)).toBe(true);
  });

  it("marks a bust, and sends a card a Second Chance cancels to the discard", () => {
    const dealt = game([n(5), n(2), n(3), n(5)]);
    const [bust] = flightsSince(hitBy(dealt, ASHA.id).log, lastSeqOf(dealt.log));
    expect(bust).toMatchObject({ tone: "bust", to: { kind: "seat", id: ASHA.id } });

    // Asha: 5 dealt, then a Second Chance; Ben and Chi stay; Asha draws a second 5.
    const saved = stayBy(
      stayBy(hitBy(game([n(5), n(2), n(3), chance(), n(5)]), ASHA.id), BEN.id),
      CHI.id,
    );
    const before = lastSeqOf(saved.log);
    const flights = flightsSince(hitBy(saved, ASHA.id).log, before);
    expect(flights).toHaveLength(1);
    expect(flights[0]).toMatchObject({ tone: "saved", to: { kind: "discard" } });
  });

  it("keeps a Freeze in the middle while its drawer picks, then flies it to the target", () => {
    const dealt = game([n(1), n(2), n(3), freeze()]);
    const drawn = hitBy(dealt, ASHA.id);
    const pendingId = drawn.pending?.card.id ?? null;
    const [held] = flightsSince(drawn.log, lastSeqOf(dealt.log), pendingId);
    expect(held).toMatchObject({ reveal: REVEAL_MS, to: null });

    const played = play(drawn, ASHA.id, { type: "target", playerId: BEN.id });
    const [away] = flightsSince(played.log, lastSeqOf(drawn.log));
    expect(away).toMatchObject({
      from: { kind: "centre" },
      to: { kind: "seat", id: BEN.id },
      card: { id: pendingId },
      reveal: 0,
    });
  });

  it("paces a Flip Three's cards at their own, shorter reveal", () => {
    const s = play(hitBy(game([n(1), n(2), n(3), flip3(), n(7), n(8), n(9)]), ASHA.id), ASHA.id, {
      type: "target",
      playerId: BEN.id,
    });
    const flights = flightsSince(s.log, 0).slice(-3);
    expect(flights.map((f) => f.reveal)).toEqual([
      FLIP_THREE_REVEAL_MS,
      FLIP_THREE_REVEAL_MS,
      FLIP_THREE_REVEAL_MS,
    ]);
    expect(flights.map((f) => f.to)).toEqual([
      { kind: "seat", id: BEN.id },
      { kind: "seat", id: BEN.id },
      { kind: "seat", id: BEN.id },
    ]);
    const start = 3 * DEAL_REVEAL_MS + REVEAL_MS;
    expect(flights.map((f) => f.delay)).toEqual([
      start,
      start + FLIP_THREE_REVEAL_MS,
      start + 2 * FLIP_THREE_REVEAL_MS,
    ]);
  });

  it("splits a reveal into flip, hold and fly that add up", () => {
    const { flip, hold, fly } = revealPhases(REVEAL_MS);
    expect(flip + hold + fly).toBe(REVEAL_MS);
    expect(hold).toBeGreaterThan(flip);
  });
});

describe("labels", () => {
  it("names cards", () => {
    expect(cardLabel(n(7))).toBe("7");
    expect(cardLabel(mod("x2"))).toBe("×2");
    expect(cardLabel(mod("+10"))).toBe("+10");
    expect(cardLabel(freeze())).toBe("Freeze");
    expect(cardLabel(flip3())).toBe("Flip Three");
  });

  it("says where a player stands", () => {
    expect(statusLabel("stayed")).toBe("Stayed");
    expect(statusLabel("frozen")).toBe("Frozen");
    expect(statusLabel("busted")).toBe("Bust");
    expect(statusLabel("active")).toBeNull();
  });

  it("describes what happened, by name", () => {
    const s = play(hitBy(game([n(1), n(2), n(3), freeze()]), ASHA.id), ASHA.id, {
      type: "target",
      playerId: BEN.id,
    });
    const names: Record<string, string> = { a: "Asha", b: "Ben", c: "Chi" };
    const freezeEntry = s.log.find((e) => e.kind === "freeze");
    if (!freezeEntry) throw new Error("No freeze");
    expect(eventText(freezeEntry, (id) => names[id] ?? id)).toBe("Asha froze Ben");
  });

  it("shows a countdown as m:ss", () => {
    expect(clock(42_000)).toBe("0:42");
    expect(clock(65_000)).toBe("1:05");
    expect(clock(-5)).toBe("0:00");
  });
});

describe("the round chip beside a total (F14)", () => {
  it("is amber while the points can still be lost", () => {
    expect(roundChip({ status: "active", roundPoints: 21 })).toEqual({ text: "+21", tone: "risk" });
  });

  it("shows nothing for an active player with no points yet", () => {
    expect(roundChip({ status: "active", roundPoints: 0 })).toBeNull();
  });

  it("is green once banked, by staying or by a Freeze", () => {
    expect(roundChip({ status: "stayed", roundPoints: 18 })).toEqual({
      text: "+18",
      tone: "banked",
    });
    expect(roundChip({ status: "frozen", roundPoints: 5 })).toEqual({ text: "+5", tone: "banked" });
  });

  it("says Bust on a bust", () => {
    expect(roundChip({ status: "busted", roundPoints: 0 })).toEqual({ text: "Bust", tone: "bust" });
  });

  it("shows nothing for players out of the round", () => {
    expect(roundChip({ status: "out", roundPoints: 0 })).toBeNull();
    expect(roundChip({ status: "left", roundPoints: 0 })).toBeNull();
  });
});

describe("hand rail columns (F16)", () => {
  it("uses four large cards a row when the rail is tall enough", () => {
    expect(handColumns(320, 460, 7, 2, 10)).toBe(4);
  });

  it("puts all seven numbers in one row on a short rail, never a lone wrapped card", () => {
    expect(handColumns(320, 260, 7, 1, 10)).toBe(7);
    expect(handColumns(320, 200, 7, 0, 10)).toBe(7);
  });

  it("never goes past seven a row", () => {
    expect(handColumns(320, 40, 8, 6, 10)).toBe(7);
  });
});

describe("the fan of cards in front of a seat", () => {
  it("narrows as more players share the table, so neighbours never touch", () => {
    const side = 600;
    expect(stackWidth(side, 4)).toBeGreaterThan(stackWidth(side, 8));
    expect(stackWidth(side, 8)).toBeGreaterThan(stackWidth(side, 12));
  });

  it("never runs wider than its share of the ring", () => {
    const side = 600;
    for (const count of [8, 10, 12, 18]) {
      const ring = 2 * Math.PI * side * 0.22;
      expect(stackWidth(side, count)).toBeLessThan(ring / count);
    }
  });
});

describe("where a seat's cards sit (F16)", () => {
  const seat = { avatar: 46, plateBottom: 53, plateWidth: 80 };
  const side = 340;
  const px = (pct: number) => (pct / 100) * side;

  it("puts the top seat's cards below its name plate", () => {
    const top = { x: 50, y: 11.5 };
    const at = stackPoint(top, side, seat, 60, 39);
    expect(px(at.y - top.y) - 39 / 2).toBeGreaterThanOrEqual(seat.plateBottom);
  });

  it("puts the bottom seat's cards just above its avatar", () => {
    const bottom = { x: 50, y: 88.5 };
    const at = stackPoint(bottom, side, seat, 60, 39);
    expect(px(bottom.y - at.y) - 39 / 2).toBeGreaterThanOrEqual(seat.avatar / 2);
    expect(at.y).toBeGreaterThan(60);
  });

  it("puts a side seat's cards clear of its plate, toward the middle", () => {
    const left = { x: 11.5, y: 50 };
    const at = stackPoint(left, side, seat, 60, 39);
    expect(px(at.x - left.x) - 60 / 2).toBeGreaterThanOrEqual(seat.plateWidth / 2);
    expect(at.y).toBeCloseTo(50);
  });
});

describe("the cards a player holds (F16)", () => {
  const numbers = [n(3), n(7)];
  const plusFour = mod("+4");

  it("keeps numbers and bonus cards", () => {
    expect(heldCards("a", [...numbers, plusFour], null)).toEqual([...numbers, plusFour]);
  });

  it("keeps a Second Chance until it is used", () => {
    const saver = chance();
    expect(heldCards("a", [...numbers, saver], null)).toEqual([...numbers, saver]);
  });

  it("drops a Freeze or Flip Three once it has been played on someone", () => {
    expect(heldCards("a", [...numbers, freeze(), flip3()], null)).toEqual(numbers);
  });

  it("shows the action card its drawer is still choosing a target for", () => {
    const card = flip3();
    const pending = { kind: "target" as const, by: "a", card, eligible: ["a", "b"] };
    expect(heldCards("a", numbers, pending)).toEqual([...numbers, card]);
    expect(heldCards("b", numbers, pending)).toEqual(numbers);
  });
});

describe("the round as it ended (F17)", () => {
  it("keeps each hand and the totals before banking until the last card lands", () => {
    // Asha and Ben stay; Chi busts on a second 2, which ends the round.
    let s = stayBy(game([n(9), n(1), n(2), n(2)]), ASHA.id);
    s = stayBy(s, BEN.id);
    s = hitBy(s, CHI.id);
    const live = buildView(s);
    expect(live.phase).toBe("summary");
    expect(live.seats.every((seat) => seat.line.length === 0)).toBe(true);
    const ended = asRoundEnded(live);
    expect(ended.phase).toBe("round");
    const chi = ended.seats.find((seat) => seat.id === CHI.id);
    expect(chi).toMatchObject({ status: "busted", roundPoints: 0, total: 0 });
    expect(chi?.line.map((card) => (card.kind === "number" ? card.value : 0))).toEqual([2, 2]);
    const ben = ended.seats.find((seat) => seat.id === BEN.id);
    expect(ben).toMatchObject({ status: "stayed", roundPoints: 1, total: 0 });
  });

  it("leaves a round in play alone", () => {
    const live = buildView(game([n(1), n(2), n(3)]));
    expect(asRoundEnded(live)).toBe(live);
  });
});
