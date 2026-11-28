import { cn } from "@playden/ui/lib/utils";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { BustOrBankView, SeatView } from "../types";
import { CardBack, type CardSize } from "./CardFace";
import { lastSeqOf } from "./flights";
import { clock, eventText } from "./labels";
import {
  FELT_RADIUS,
  pilePoints,
  RAIL_OUTER,
  placeSeats,
  seatSize,
  stackPoint,
  stackWidth,
} from "./layout";
import { Flights, type Geometry, HeldCard, revealWidth } from "./Reveal";
import { SEAT_BOX, SeatStack, SeatToken } from "./SeatToken";
import type { InFlight } from "./useFlights";

/** A fine woven grain over the felt, so it reads as cloth rather than flat colour. */
const SMALLER = { lg: "md", md: "sm", sm: "sm" } as const;

const FELT_GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.07 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
/** Turned mahogany: a top sheen over fine concentric grain rings (F15). */
const MAHOGANY_RAIL =
  "radial-gradient(circle at 50% 12%, rgb(255 255 255 / 0.22), transparent 55%), repeating-radial-gradient(circle at 50% 50%, #5a2414 0 2px, #7a3520 2px 5px, #5a2414 5px 6px, #3e170c 6px 10px), #5a2414";
/** Below this many px across, the table uses smaller tokens and piles. */
const COMPACT_PX = 400;

type Banner = { key: number; text: string };

/**
 * A short banner as a round starts ("Round 4 · Meera deals"). A Flip 7 has none: its card is
 * revealed in a gold ring with the caption, and the round summary marks it (F17).
 */
function useBanner(
  view: BustOrBankView,
  nameOf: (id: string) => string,
  /** A card is in the middle: the banner would cover it, so it gives way. */
  busy: boolean,
): Banner | null {
  const seen = useRef(lastSeqOf(view.log));
  const [banner, setBanner] = useState<Banner | null>(null);
  useEffect(() => {
    const fresh = view.log.filter((entry) => entry.seq > seen.current);
    seen.current = lastSeqOf(view.log);
    const start = fresh.find((entry) => entry.kind === "roundStart");
    if (start) setBanner({ key: start.seq, text: eventText(start, nameOf) ?? "" });
  }, [view.log, nameOf]);
  // Its own timer, so a view arriving mid-banner never leaves it up.
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 1_600);
    return () => clearTimeout(timer);
  }, [banner]);
  return busy ? null : banner;
}

function Pile({
  at,
  label,
  count,
  side,
  showLabel,
  children,
}: {
  at: { x: number; y: number };
  label: string;
  /** Small tables keep only the count badge, so the label never meets a seat's cards. */
  showLabel: boolean;
  count: number;
  /** Which top corner the count sits on: the outer one, clear of the cards above. */
  side: "left" | "right";
  children: ReactNode;
}) {
  return (
    // Centred on the point itself, so flights start and land on the card.
    <div
      className="absolute z-[4] -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${at.x}%`, top: `${at.y}%` }}
    >
      {children}
      <span
        className={cn(
          "absolute -top-2 z-[1] min-w-6",
          side === "left" ? "-left-2.5" : "-right-2.5",
        )}
      >
        <span className="block rounded-full bg-[#0c0f16] px-1.5 text-center font-heading text-xs leading-5 font-bold text-[#eef3fb] tabular-nums shadow ring-1 ring-white/15">
          {count}
        </span>
      </span>
      {showLabel && (
        <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 text-xs leading-none font-semibold tracking-wide whitespace-nowrap text-[#e8dcc0]/70 uppercase">
          {label}
        </span>
      )}
    </div>
  );
}

/** The round table (F15): seats around a walnut circle, the piles and what's happening in the middle. */
export function Table({
  view,
  me,
  now,
  side,
  viewing,
  chosen,
  colorOf,
  air,
  onSeat,
}: {
  view: BustOrBankView;
  me: string;
  now: number;
  /** The table's width and height in px. */
  side: number;
  viewing: string | null;
  chosen: string | null;
  colorOf: (id: string) => number;
  /** The cards in the air and the reveal in the middle (F17). */
  air: InFlight;
  onSeat: (id: string) => void;
}) {
  const places = useMemo(
    () =>
      placeSeats(
        view.seats.map((s) => s.id),
        me,
      ),
    [view.seats, me],
  );
  const compact = side < COMPACT_PX;
  const crowd = seatSize(side, view.seats.length);
  const size = compact ? SMALLER[crowd] : crowd;
  const fan = stackWidth(side, view.seats.length);
  // Each seat's cards go just clear of its own avatar and plate, measured in px.
  const placeById = useMemo(
    () =>
      new Map(
        places.map((p) => {
          const at = stackPoint(p, side, SEAT_BOX[size], fan, compact ? 31 : 39);
          return [p.id, { ...p, stackX: at.x, stackY: at.y }];
        }),
      ),
    [places, side, size, fan, compact],
  );
  const names = useMemo(() => new Map(view.seats.map((s) => [s.id, s.name])), [view.seats]);
  const nameOf = useMemo(() => (id: string) => names.get(id) ?? "Someone", [names]);
  const piles = pilePoints(compact);
  const crowded = view.seats.length > 6;
  const pileSize: CardSize = crowded || side < 560 ? "sm" : "md";
  const geometry: Geometry = {
    places: placeById,
    piles,
    revealPx: revealWidth(side),
    pilePx: pileSize === "md" ? 48 : 36,
    fanPx: compact ? 22 : 28,
  };
  // A Freeze or Flip Three waits face up in the middle once it has been revealed.
  const held =
    view.phase === "round" &&
    view.pending &&
    !air.revealing &&
    !air.hidden.has(view.pending.card.id)
      ? view.pending
      : null;
  // The middle's text waits while any card is in the air (the deal too: the round banner says
  // what's happening) or one waits face up, so it never flickers card by card.
  const middleBusy = air.flying.length > 0 || held !== null;
  const banner = useBanner(view, nameOf, air.revealing || held !== null);

  // The next decision opens once the cards before it have been revealed (section 13).
  const acting = now >= view.actsFrom ? (view.pending?.by ?? view.turn) : null;
  const timeLeft =
    view.turnEndsAt !== null
      ? Math.max(0, view.turnEndsAt - now) / (view.turnSeconds * 1000)
      : null;
  const choosingHere = view.pending !== null && view.pending.by === me;
  const latest = view.log.at(-1);
  const headline = latest ? eventText(latest, nameOf) : null;

  let status: string;
  if (view.phase === "over") status = "Game over";
  else if (view.phase === "summary") status = "Round over";
  else if (view.phase === "final") status = "Final round";
  else if (view.waiting) {
    status = `Waiting for ${nameOf(view.waiting.player)} · ${clock(now - view.waiting.since)}`;
  } else if (view.pending) {
    // Short, so it fits the middle on one line; the action panel spells out the card.
    status = view.pending.by === me ? "Pick a player" : `${nameOf(view.pending.by)} is picking`;
  } else if (view.turn) {
    status = view.turn === me ? "Your turn" : `${nameOf(view.turn)}'s turn`;
  } else status = "Dealing…";
  const myMoment = choosingHere || (view.turn === me && view.phase === "round");

  return (
    <div
      data-table-root
      className="relative shrink-0 select-none"
      style={{ width: side, height: side }}
    >
      {/* Monte Carlo: turned mahogany rail, a brass pinstripe, emerald felt (F15). */}
      <div
        className="absolute rounded-full shadow-[0_24px_50px_rgb(0_0_0/0.5),0_0_0_1px_rgb(0_0_0/0.7)]"
        style={{
          inset: `${50 - RAIL_OUTER}%`,
          background: MAHOGANY_RAIL,
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          inset: `${50 - FELT_RADIUS - 0.9}%`,
          boxShadow: "0 0 0 2px #c9a24e, inset 0 0 0 1px rgb(0 0 0 / 0.55)",
        }}
      />
      <div
        className="absolute overflow-hidden rounded-full shadow-[inset_0_10px_40px_rgb(0_0_0/0.6),inset_0_-2px_10px_rgb(150_220_180/0.08)]"
        style={{
          inset: `${50 - FELT_RADIUS}%`,
          background: `${FELT_GRAIN}, radial-gradient(circle at 50% 40%, #1e7350 0%, #155a3d 45%, #0e432d 80%, #09301f 100%)`,
        }}
      >
        <div className="absolute inset-[16%] rounded-full border border-[rgb(214_178_98/0.14)]" />
      </div>

      {!compact && (
        <>
          <Pile
            at={piles.draw}
            label="Deck"
            count={view.deckCount}
            side="left"
            showLabel={!compact}
          >
            <div className="relative">
              {view.deckCount > 1 && (
                <CardBack size={pileSize} className="absolute top-0.5 left-0.5 opacity-70" />
              )}
              {view.deckCount > 0 ? (
                <CardBack size={pileSize} className="relative" />
              ) : (
                <EmptyPile size={pileSize} />
              )}
            </div>
          </Pile>
          <Pile
            at={piles.discard}
            label="Discard"
            count={view.discardCount}
            side="right"
            showLabel={!compact}
          >
            {view.discardCount > 0 ? (
              <div className="relative">
                {view.discardCount > 1 && (
                  <CardBack
                    size={pileSize}
                    className="absolute top-0.5 left-0.5 opacity-60 brightness-[0.6]"
                  />
                )}
                <CardBack size={pileSize} className="relative brightness-[0.6]" />
              </div>
            ) : (
              <EmptyPile size={pileSize} />
            )}
          </Pile>
        </>
      )}

      {/* The round sits in the board's empty corner, clear of the seats and piles. */}
      <div className="absolute top-0 left-0 z-[6] flex flex-col leading-tight">
        <span className="font-heading text-lg font-bold text-foreground">
          {view.tiebreak ? "Tiebreak" : `Round ${view.round}`}
        </span>
        <span className="text-sm font-medium text-muted-foreground">Target {view.targetScore}</span>
      </div>

      <div
        className={cn(
          "absolute left-1/2 z-[6] flex -translate-x-1/2 flex-col items-center gap-1 text-center text-[#f4f7fc] transition-opacity duration-300",
          middleBusy && "opacity-0",
          compact ? "top-[57%] w-[34%]" : crowded ? "top-[55%] w-[32%]" : "top-[54.5%] w-[42%]",
        )}
      >
        <p
          key={status}
          className={cn(
            "font-heading leading-tight font-bold animate-in fade-in",
            compact || crowded ? "text-lg" : "text-2xl",
            myMoment && "text-[#f7c548]",
          )}
        >
          {status}
        </p>
        {/* A phone table has no room for more; the action panel shows the last move. */}
        {headline && !compact && (
          <p
            key={latest?.seq}
            className={cn(
              "line-clamp-1",
              "leading-snug text-[#efe6d2]/85 animate-in fade-in slide-in-from-bottom-1",
              compact ? "text-sm" : "text-base",
            )}
          >
            {headline}
          </p>
        )}
      </div>

      {view.seats.map((shownSeat: SeatView) => {
        const seat = air.beforeLanding(shownSeat);
        const place = placeById.get(seat.id);
        if (!place) return null;
        const eligible = choosingHere && (view.pending?.eligible.includes(seat.id) ?? false);
        return (
          <div key={seat.id}>
            <SeatStack
              seat={seat}
              place={place}
              compact={compact}
              maxWidth={fan}
              pending={view.pending}
              hidden={air.hidden}
              onTap={() => onSeat(seat.id)}
            />
            <SeatToken
              seat={seat}
              color={colorOf(seat.id)}
              place={place}
              size={size}
              isMe={seat.id === me}
              inRound={view.phase === "round"}
              isActing={view.phase === "round" && seat.id === acting}
              timeLeft={seat.id === acting && !view.waiting ? timeLeft : null}
              eligible={eligible}
              chosen={chosen === seat.id}
              viewing={viewing === seat.id}
              onTap={() => onSeat(seat.id)}
            />
          </div>
        );
      })}

      {held && <HeldCard pending={held} g={geometry} me={me} nameOf={nameOf} />}
      <Flights air={air} g={geometry} me={me} nameOf={nameOf} />

      {banner && (
        <div
          key={banner.key}
          className={cn(
            "pointer-events-none absolute inset-x-0 top-[40%] z-40 mx-auto w-fit max-w-[86%] -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0a1f16]/92 px-6 py-3 text-center font-heading text-xl font-bold text-[#f4f7fc] shadow-[0_10px_30px_rgb(0_0_0/0.5)] animate-in fade-in zoom-in-90 duration-300",
          )}
        >
          {banner.text}
        </div>
      )}
    </div>
  );
}

function EmptyPile({ size }: { size: CardSize }) {
  return (
    <div
      className={cn(
        "aspect-[5/7] rounded-lg border-2 border-dashed border-[#e8dcc0]/25",
        size === "md" ? "w-12" : size === "sm" ? "w-9" : "w-7",
      )}
    />
  );
}
