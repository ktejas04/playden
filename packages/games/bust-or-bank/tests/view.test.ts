import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { bustOrBank, createGame } from "../engine";
import { n } from "./cards";
import { ASHA, BEN, CHI, NOW, THREE, game, hitBy } from "./kit";

describe("what everyone sees (spec 11)", () => {
  it("never contains the deck order, only its size", () => {
    const s = createGame(THREE, DEFAULT_CONFIG, 3, NOW);
    const top = s.deck.slice(0, 5).map((c) => c.id);
    for (const viewer of [ASHA.id, "spectator"]) {
      const view = bustOrBank.view(s, viewer);
      const text = JSON.stringify(view);
      expect(view.deckCount).toBe(s.deck.length);
      expect(text).not.toContain('"deck"');
      for (const id of top) expect(text).not.toContain(`"${id}"`);
    }
  });

  it("shows every player the same table, spectators included", () => {
    const s = hitBy(game([n(1), n(2), n(3), n(4)]), ASHA.id);
    expect(bustOrBank.view(s, ASHA.id)).toEqual(bustOrBank.view(s, "spectator"));
    expect(bustOrBank.view(s, BEN.id)).toEqual(bustOrBank.view(s, CHI.id));
  });

  it("gives each seat its total plus this round's points so far, the total alone after a bust (F14)", () => {
    let s = game([n(5), n(2), n(3), n(7), n(9), n(4), n(5)]);
    s = hitBy(s, ASHA.id);
    const asha = bustOrBank.view(s, BEN.id).seats.find((seat) => seat.id === ASHA.id);
    expect(asha).toMatchObject({ total: 0, roundPoints: 12, uniques: 2 });
    s = hitBy(hitBy(hitBy(s, BEN.id), CHI.id), ASHA.id);
    const busted = bustOrBank.view(s, BEN.id).seats.find((seat) => seat.id === ASHA.id);
    expect(busted).toMatchObject({ status: "busted", roundPoints: 0 });
  });

  it("shows the open choice and who may be chosen", () => {
    const s = hitBy(
      game([n(1), n(2), n(3), { id: "fz", kind: "action", action: "freeze" }]),
      ASHA.id,
    );
    expect(bustOrBank.view(s, BEN.id).pending).toMatchObject({
      kind: "target",
      by: ASHA.id,
      eligible: [ASHA.id, BEN.id, CHI.id],
    });
    expect(bustOrBank.view(s, BEN.id).turn).toBeNull();
  });
});
