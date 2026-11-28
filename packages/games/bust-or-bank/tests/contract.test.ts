import { describeGameContract } from "@playden/engine/testing";
import { describe, vi } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { bustOrBank } from "../engine";
import type { BustOrBankMove, BustOrBankState } from "../types";

// Whole random games with up to 18 players take a few seconds each.
vi.setConfig({ testTimeout: 60_000 });

/** Moves worth trying for a player: the open decision's legal answers, or summary taps. */
function sampleMoves(s: BustOrBankState, playerId: string): BustOrBankMove[] {
  const view = bustOrBank.view(s, playerId);
  const moves: BustOrBankMove[] =
    view.phase === "summary" ? [{ type: "continue" }, { type: "startNext" }] : [];
  if (view.waiting?.hostPrompt)
    moves.push({ type: "away", choice: "play" }, { type: "away", choice: "wait" });
  if (view.turn === playerId) moves.push({ type: "hit" }, { type: "hit" }, { type: "stay" });
  if (view.pending?.by === playerId) {
    for (const id of view.pending.eligible) {
      moves.push(
        view.pending.kind === "target"
          ? { type: "target", playerId: id }
          : { type: "give", playerId: id },
      );
    }
  }
  return moves;
}

const seats = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));

for (const count of [3, 8, 18]) {
  describe(`${count} players`, () => {
    describeGameContract(bustOrBank, {
      seats: seats(count),
      config: { ...DEFAULT_CONFIG, targetScore: 100 },
      sampleMoves,
      seeds: [1, 2, 3, 4, 5],
      // Moves tried before a reveal has played out are refused (section 13), so allow plenty.
      maxSteps: 12_000,
    });
  });
}
