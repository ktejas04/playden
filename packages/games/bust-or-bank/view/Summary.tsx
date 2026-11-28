import { Button } from "@playden/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@playden/ui/components/dialog";
import { cn } from "@playden/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import type { BustOrBankMove, BustOrBankView, RoundSummary, SummaryRow } from "../types";
import { CardFace } from "./CardFace";
import { heldCards } from "./hand";

/** Flip 7 first, then by round points. */
function ordered(summary: RoundSummary): SummaryRow[] {
  return [...summary.rows].sort(
    (a, b) =>
      Number(b.id === summary.flip7By) - Number(a.id === summary.flip7By) || b.points - a.points,
  );
}

function Rows({
  summary,
  nameOf,
  ticks,
}: {
  summary: RoundSummary;
  nameOf: (id: string) => string;
  ticks?: Record<string, number>;
}) {
  return (
    <ul className="divide-y">
      {ordered(summary).map((row) => (
        <li key={row.id} className="flex items-center gap-2 py-3">
          <span className="w-4 shrink-0">
            {ticks?.[row.id] !== undefined && <CheckIcon className="size-4 text-success" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">
              {nameOf(row.id)}
              {row.id === summary.flip7By && (
                <span className="ml-1.5 rounded-md bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
                  FLIP 7
                </span>
              )}
            </span>
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {heldCards(row.id, row.line, null).map((card) => (
                <CardFace
                  key={card.id}
                  card={card}
                  size="sm"
                  duplicate={card.id === row.duplicateId}
                />
              ))}
            </span>
          </span>
          <span
            className={cn(
              "w-14 text-right text-base font-bold tabular-nums",
              row.status === "busted" ? "text-destructive" : "text-success",
            )}
          >
            {row.status === "busted" ? "Bust" : `+${row.points}`}
          </span>
          <span className="w-12 text-right font-heading text-xl font-bold tabular-nums">
            {row.total}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The round summary (F13): a card everyone taps Continue on, as Sketch Battle's. */
export function SummaryDialog({
  view,
  me,
  now,
  nameOf,
  sendMove,
}: {
  view: BustOrBankView;
  me: string;
  now: number;
  nameOf: (id: string) => string;
  sendMove: (move: BustOrBankMove) => void;
}) {
  const summary = view.summary;
  const final = view.phase === "final";
  if ((view.phase !== "summary" && !final) || !summary) return null;
  const seated = me !== "spectator" && view.seats.some((s) => s.id === me && s.status !== "left");
  const tapped = view.continued[me];
  const canForce = tapped !== undefined && now >= tapped + view.forceNextMs;
  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl font-bold">
            {final ? "Final round" : `Round ${summary.round} over`}
          </DialogTitle>
          <DialogDescription>
            {final
              ? view.winner === null
                ? "Nobody is left to win."
                : `${view.winner === me ? "You win" : `${nameOf(view.winner)} wins`} with ${
                    view.seats.find((s) => s.id === view.winner)?.total ?? 0
                  } points!`
              : summary.tiebreakNext
                ? `Tied at the top: ${summary.nextPlayers.map(nameOf).join(" and ")} play a tiebreak round.`
                : summary.nextDealer
                  ? `Next dealer: ${nameOf(summary.nextDealer)}`
                  : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[55vh] overflow-y-auto">
          <Rows summary={summary} nameOf={nameOf} ticks={view.continued} />
        </div>
        {/* The final round holds, then the results follow on their own, as Sketch Battle (F18). */}
        {final ? null : seated ? (
          tapped === undefined ? (
            <Button size="lg" onClick={() => sendMove({ type: "continue" })}>
              Continue
            </Button>
          ) : (
            <Button
              size="lg"
              variant="secondary"
              disabled={!canForce}
              onClick={() => sendMove({ type: "startNext" })}
            >
              {canForce ? "Start next round" : "Waiting for the others…"}
            </Button>
          )
        ) : (
          <p className="text-center text-sm text-muted-foreground">Waiting for the players…</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
