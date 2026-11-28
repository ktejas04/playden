import { hasSecondChance, uniqueNumbers } from "../scoring";
import type { BustOrBankView } from "../types";

/**
 * The table as the round ended, rebuilt from its summary: each hand, status and round points,
 * and the totals before this round's points were added. Shown while the round's last card is
 * still being revealed, so it lands in its place and nothing is cleared or added up early (F17).
 */
export function asRoundEnded(view: BustOrBankView): BustOrBankView {
  const summary = view.summary;
  if (!summary || (view.phase !== "summary" && view.phase !== "final")) return view;
  const rows = new Map(summary.rows.map((row) => [row.id, row]));
  return {
    ...view,
    phase: "round",
    turn: null,
    pending: null,
    seats: view.seats.map((seat) => {
      const row = rows.get(seat.id);
      if (!row) return seat;
      return {
        ...seat,
        line: row.line,
        duplicateId: row.duplicateId,
        status: row.status,
        total: row.total - row.points,
        roundPoints: row.points,
        uniques: uniqueNumbers(row.line, row.duplicateId),
        secondChance: hasSecondChance(row.line),
      };
    }),
  };
}
