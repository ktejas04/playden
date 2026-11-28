import { useReducedMotion } from "@playden/ui/lib/motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { scoreLine, uniqueNumbers } from "../scoring";
import type { BustOrBankView, SeatView } from "../types";
import { type Flight, flightsSince, lastSeqOf } from "./flights";

export interface InFlight {
  flying: Flight[];
  land: (key: string) => void;
  /** A card is being shown in the middle of the table right now. */
  revealing: boolean;
  /** Cards still on their way: the fans and the hand panel leave them out until they land. */
  hidden: ReadonlySet<string>;
  /** A seat as it looked before the cards in the air arrived: the score, count and a bust
   * change when they land. */
  beforeLanding: (seat: SeatView) => SeatView;
}

/**
 * The cards in the air (D65, F17). With reduced motion only the reveals play, as a fade in the
 * middle. A hidden tab drops what's queued, so coming back never replays a backlog.
 */
export function useFlights(view: BustOrBankView): InFlight {
  const reduced = useReducedMotion() ?? false;
  const seen = useRef(lastSeqOf(view.log));
  const [flying, setFlying] = useState<Flight[]>([]);
  const pendingId = view.pending?.card.id ?? null;

  useEffect(() => {
    const fresh = flightsSince(view.log, seen.current, pendingId);
    seen.current = lastSeqOf(view.log);
    const shown = reduced ? fresh.filter((flight) => flight.reveal > 0) : fresh;
    if (shown.length > 0 && !document.hidden) setFlying((now) => [...now, ...shown]);
  }, [view.log, pendingId, reduced]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setFlying([]);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const land = useCallback(
    (key: string) => setFlying((now) => now.filter((flight) => flight.key !== key)),
    [],
  );

  return useMemo(() => {
    const hidden = new Set(flying.flatMap((flight) => (flight.card ? [flight.card.id] : [])));
    const busting = new Set(
      flying.flatMap((flight) =>
        flight.tone === "bust" && flight.to?.kind === "seat" ? [flight.to.id] : [],
      ),
    );
    return {
      flying,
      land,
      revealing: flying.some((flight) => flight.reveal > 0),
      hidden,
      beforeLanding: (seat) => {
        const bust = busting.has(seat.id);
        // A bust that ends the round clears the lines, so check the bust first.
        if (!bust && !seat.line.some((card) => hidden.has(card.id))) return seat;
        const line = seat.line.filter((card) => !hidden.has(card.id));
        // The line stays whole: the fan keeps an empty place for a card in the air.
        return {
          ...seat,
          roundPoints: scoreLine(line, false),
          uniques: uniqueNumbers(line),
          ...(bust && { status: "active" as const, duplicateId: null }),
        };
      },
    };
  }, [flying, land]);
}
