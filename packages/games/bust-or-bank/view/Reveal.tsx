import { AnimatePresence, motion, useReducedMotion } from "@playden/ui/lib/motion";
import { cn } from "@playden/ui/lib/utils";
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import type { BustOrBankView, Card } from "../types";
import { CardBack, CardFace } from "./CardFace";
import { type Flight, revealPhases, type Spot } from "./flights";
import { cardLabel } from "./labels";
import type { Piles, Placement } from "./layout";
import type { InFlight } from "./useFlights";

/** A soft start and a long, gentle landing for a revealed card's flight. */
const SETTLE = [0.45, 0, 0.2, 1] as const;
/** A plain flight's time across the table, in s. */
const FLIGHT_SECONDS = 0.45;
/** Where a card is revealed: the middle of the felt, just above centre, clear of the top seats' cards (F17). */
export const REVEAL_POINT = { x: 50, y: 48 };

/** The revealed card's width in px: as large as the middle allows, clear of the seats' cards. */
export const revealWidth = (side: number) => Math.min(160, Math.round(side * 0.19));

export interface Geometry {
  places: Map<string, Placement>;
  piles: Piles;
  /** Card widths in px: revealed, on the piles, in a seat's fan. */
  revealPx: number;
  pilePx: number;
  fanPx: number;
}

function pointOf(spot: Spot, g: Geometry): { x: number; y: number } {
  if (spot.kind === "deck") return g.piles.draw;
  if (spot.kind === "discard") return g.piles.discard;
  if (spot.kind === "centre") return REVEAL_POINT;
  const place = g.places.get(spot.id);
  return place ? { x: place.stackX, y: place.stackY } : g.piles.draw;
}

/** The width a card has at a spot, so a flight shrinks or grows to fit where it lands. */
function widthAt(spot: Spot, g: Geometry): number {
  if (spot.kind === "seat") return g.fanPx;
  if (spot.kind === "centre") return g.revealPx;
  return g.pilePx;
}

/** The words under a revealed card. */
function caption(flight: Flight, me: string, nameOf: (id: string) => string): string {
  const who = flight.by === me ? "You" : nameOf(flight.by ?? "");
  const label = flight.card ? cardLabel(flight.card) : "a card";
  if (flight.tone === "bust") return flight.by === me ? "You bust!" : `${who} busts!`;
  if (flight.tone === "saved") return `Second Chance saves ${flight.by === me ? "you" : who}`;
  if (flight.tone === "flip7") return `${who}: Flip 7!`;
  return `${who} drew ${label}`;
}

const CAPTION = "absolute top-full left-1/2 mt-2 -translate-x-1/2 text-center whitespace-nowrap";

/** The card itself, as large as the reveal, with a back to turn over from. */
function TwoSided({
  card,
  flip,
  delay,
  reduced,
}: {
  card: Card;
  flip: number;
  delay: number;
  reduced: boolean;
}) {
  return (
    <div style={{ perspective: 900 }}>
      <motion.div
        className="relative"
        style={{ transformStyle: "preserve-3d" }}
        // Lifted off the felt as it turns: rises a little and settles at full size.
        initial={reduced ? { rotateY: 0 } : { rotateY: 180, scale: 0.9, y: 14 }}
        animate={{ rotateY: 0, scale: 1, y: 0 }}
        transition={{ delay, duration: flip, ease: [0.22, 1, 0.36, 1] }}
      >
        <div style={{ backfaceVisibility: "hidden" }}>
          <CardFace card={card} size="fill" className="shadow-[0_14px_36px_rgb(0_0_0/0.55)]" />
        </div>
        <div
          className="absolute inset-0"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <CardBack size="fill" />
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Where a card lands, in percent of the table: its own kept place in a seat's fan when there is
 * one (measured once, before the first paint), so it never lands on top of the fan and then
 * jumps; otherwise the spot itself.
 */
function useLanding(spot: Spot | null, cardId: string | undefined, g: Geometry) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const fallback = spot ? pointOf(spot, g) : REVEAL_POINT;
    const slot =
      spot?.kind === "seat" && cardId
        ? document.querySelector(`[data-fan-card="${CSS.escape(cardId)}"]`)
        : null;
    const table = slot?.closest("[data-table-root]");
    if (!slot || !table) {
      setAt(fallback);
      return;
    }
    const s = slot.getBoundingClientRect();
    const t = table.getBoundingClientRect();
    setAt({
      x: ((s.left + s.width / 2 - t.left) / t.width) * 100,
      y: ((s.top + s.height / 2 - t.top) / t.height) * 100,
    });
    // Once: the fan is already laid out for the card when the flight starts.
  }, []);
  return at;
}

/** True from `from` ms after mount until `to` ms (or for good when `to` is null). */
function useCaptionWindow(from: number, to: number | null): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const timers = [setTimeout(() => setOn(true), from)];
    if (to !== null) timers.push(setTimeout(() => setOn(false), to));
    return () => timers.forEach(clearTimeout);
  }, [from, to]);
  return on;
}

/** A card drawn on a turn: turned over in the middle at full size, held, then flown off (F17). */
function Revealed({
  flight,
  g,
  me,
  nameOf,
  reduced,
  onDone,
}: {
  flight: Flight;
  g: Geometry;
  me: string;
  nameOf: (id: string) => string;
  reduced: boolean;
  onDone: () => void;
}) {
  const phase = revealPhases(flight.reveal);
  const s = (ms: number) => ms / 1000;
  const delay = s(flight.delay);
  const stays = flight.to === null;
  const total = s(stays ? phase.flip + phase.hold : flight.reveal);
  const leave = (phase.flip + phase.hold) / (stays ? phase.flip + phase.hold : flight.reveal);
  const landing = useLanding(flight.to, flight.card?.id, g);
  const to = landing ?? REVEAL_POINT;
  const scale = flight.to ? widthAt(flight.to, g) / g.revealPx : 1;
  const card = flight.card;
  // The caption comes with the card and goes as it flies off.
  const captionOn = useCaptionWindow(
    flight.delay,
    stays ? null : flight.delay + phase.flip + phase.hold - 150,
  );
  if (!card || !landing) return null;

  // Reduced motion: no turn and no flight, just a fade in the middle.
  const moving = !reduced && !stays;
  const tone = flight.tone;

  return (
    <motion.div
      className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
      style={{ width: g.revealPx, left: `${REVEAL_POINT.x}%`, top: `${REVEAL_POINT.y}%` }}
      initial={{ opacity: 0 }}
      animate={{
        opacity: reduced && !stays ? [0, 1, 1, 0] : [0, 1, 1],
        ...(moving && {
          left: [`${REVEAL_POINT.x}%`, `${REVEAL_POINT.x}%`, `${to.x}%`],
          top: [`${REVEAL_POINT.y}%`, `${REVEAL_POINT.y}%`, `${to.y}%`],
          scale: [1, 1, scale],
        }),
      }}
      transition={{
        delay,
        duration: total,
        opacity: {
          delay,
          duration: total,
          times: reduced && !stays ? [0, 0.12, 0.88, 1] : [0, 0.08, 1],
        },
        left: { delay, duration: total, times: [0, leave, 1], ease: SETTLE },
        top: { delay, duration: total, times: [0, leave, 1], ease: SETTLE },
        scale: { delay, duration: total, times: [0, leave, 1], ease: SETTLE },
      }}
      onAnimationComplete={onDone}
    >
      <motion.div
        animate={tone === "bust" && !reduced ? { x: [0, 0, -9, 9, -7, 7, -3, 0] } : undefined}
        transition={{
          delay: delay + s(phase.flip),
          duration: Math.min(0.5, s(phase.hold)),
        }}
      >
        <TwoSided card={card} flip={s(phase.flip)} delay={delay} reduced={reduced} />
        {tone && (
          <motion.span
            className={cn(
              "pointer-events-none absolute -inset-1.5 rounded-[clamp(8px,0.95rem,16px)]",
              tone === "bust" && "ring-4 ring-[#ff6b5b] shadow-[0_0_28px_rgb(255_107_91/0.7)]",
              tone === "saved" && "ring-4 ring-[#55d6bf] shadow-[0_0_28px_rgb(85_214_191/0.6)]",
              tone === "flip7" && "ring-4 ring-[#f7c548] shadow-[0_0_32px_rgb(247_197_72/0.75)]",
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + s(phase.flip), duration: 0.15 }}
          />
        )}
      </motion.div>
      <motion.p
        className={cn(
          CAPTION,
          "font-heading font-bold text-[#f4f7fc] drop-shadow-[0_2px_4px_rgb(0_0_0/0.7)]",
          g.revealPx < 100 ? "text-base" : "text-xl",
          tone === "bust" && "text-[#ff8a7c]",
          tone === "flip7" && "text-[#f7c548]",
          flight.by === me && !tone && "text-[#f7c548]",
        )}
        // Shown from the moment the card is face up until it starts to fly.
        initial={{ opacity: 0, y: 6 }}
        animate={captionOn ? { opacity: 1, y: 0 } : { opacity: 0, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        {caption(flight, me, nameOf)}
      </motion.p>
    </motion.div>
  );
}

/** A card flying straight from one spot to another: the deal, a played action, a discard. */
function Plain({ flight, g, onDone }: { flight: Flight; g: Geometry; onDone: () => void }) {
  const from = pointOf(flight.from, g);
  const landing = useLanding(flight.to, flight.card?.id, g);
  const width = widthAt(flight.from, g);
  const scale = flight.to ? widthAt(flight.to, g) / width : 1;
  const fromCentre = flight.from.kind === "centre";
  if (!landing) return null;
  const to = flight.to ? landing : from;
  return (
    <motion.div
      className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
      style={{ width }}
      initial={{
        left: `${from.x}%`,
        top: `${from.y}%`,
        opacity: fromCentre ? 1 : 0,
        scale: 1,
        rotate: fromCentre ? 0 : -6,
      }}
      animate={{ left: `${to.x}%`, top: `${to.y}%`, opacity: 1, scale, rotate: 0 }}
      // Its own quick fade: the flight's start delay must not hold a landed card on screen.
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ delay: flight.delay / 1000, duration: FLIGHT_SECONDS, ease: "easeOut" }}
      onAnimationComplete={onDone}
    >
      {flight.card ? <CardFace card={flight.card} size="fill" /> : <CardBack size="fill" />}
    </motion.div>
  );
}

/** Every card in the air (D65), reveals included (F17). */
export function Flights({
  air,
  g,
  me,
  nameOf,
}: {
  air: InFlight;
  g: Geometry;
  me: string;
  nameOf: (id: string) => string;
}) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {air.flying.map((flight) =>
        flight.reveal > 0 ? (
          <Revealed
            key={flight.key}
            flight={flight}
            g={g}
            me={me}
            nameOf={nameOf}
            reduced={reduced}
            onDone={() => air.land(flight.key)}
          />
        ) : (
          <Plain key={flight.key} flight={flight} g={g} onDone={() => air.land(flight.key)} />
        ),
      )}
    </AnimatePresence>
  );
}

/**
 * A Freeze, Flip Three or spare Second Chance waiting in the middle, face up, while its drawer
 * picks a player (F17). It flies to them once they have.
 */
export function HeldCard({
  pending,
  g,
  me,
  nameOf,
}: {
  pending: NonNullable<BustOrBankView["pending"]>;
  g: Geometry;
  me: string;
  nameOf: (id: string) => string;
}): ReactNode {
  const mine = pending.by === me;
  const label = cardLabel(pending.card);
  return (
    <div
      className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
      style={{ width: g.revealPx, left: `${REVEAL_POINT.x}%`, top: `${REVEAL_POINT.y}%` }}
    >
      <CardFace card={pending.card} size="fill" className="shadow-[0_14px_36px_rgb(0_0_0/0.55)]" />
      <div className={cn(CAPTION, "flex flex-col items-center leading-tight")}>
        <span
          className={cn(
            "font-heading font-bold drop-shadow-[0_2px_4px_rgb(0_0_0/0.7)]",
            g.revealPx < 100 ? "text-base" : "text-xl",
            mine ? "text-[#f7c548]" : "text-[#f4f7fc]",
          )}
        >
          {mine ? "Pick a player" : `${nameOf(pending.by)} is picking`}
        </span>
        <span className="text-sm text-[#efe6d2]/85 drop-shadow-[0_1px_3px_rgb(0_0_0/0.7)]">
          {pending.kind === "give"
            ? "a spare Second Chance"
            : `${mine ? "You" : nameOf(pending.by)} drew ${label}`}
        </span>
      </div>
    </div>
  );
}
