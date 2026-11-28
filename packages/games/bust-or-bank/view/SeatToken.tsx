import { cn } from "@playden/ui/lib/utils";
import { CheckIcon, ShieldIcon, SnowflakeIcon, WifiOffIcon, XIcon } from "lucide-react";
import type { BustOrBankView, SeatView } from "../types";
import { CardFace } from "./CardFace";
import { heldCards } from "./hand";
import { type ChipTone, roundChip } from "./labels";
import type { Placement, SeatBox } from "./layout";

export type TokenSize = "lg" | "md" | "sm";

/** Avatar diameter in px per size. */
const AVATAR_PX: Record<TokenSize, number> = { lg: 54, md: 46, sm: 38 };
/** How much of the plate tucks under the avatar, in px (its -mt-2.5). */
const PLATE_TUCK = 10;
/** Each size's footprint, for placing its cards clear of it (stackPoint). */
export const SEAT_BOX: Record<TokenSize, SeatBox> = {
  lg: { avatar: 54, plateBottom: 27 - PLATE_TUCK + 48, plateWidth: 92 },
  md: { avatar: 46, plateBottom: 23 - PLATE_TUCK + 42, plateWidth: 80 },
  sm: { avatar: 38, plateBottom: 19 - PLATE_TUCK + 37, plateWidth: 64 },
};
const AVATAR_TEXT: Record<TokenSize, string> = { lg: "text-xl", md: "text-lg", sm: "text-sm" };
/** The name plate per size; nothing goes under 12 px. */
const PLATE: Record<TokenSize, { box: string; name: string; total: string }> = {
  lg: { box: "min-w-[4.5rem] px-2.5 py-1", name: "max-w-24 text-sm", total: "text-lg" },
  md: { box: "min-w-16 px-2 py-0.5", name: "max-w-20 text-sm", total: "text-base" },
  sm: { box: "min-w-12 px-1.5 py-0.5", name: "max-w-16 text-xs", total: "text-sm" },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const CHIP: Record<ChipTone, string> = {
  risk: "bg-[#f7c548] text-[#2b1d02]",
  banked: "bg-[#3ccb97] text-[#062a1c]",
  bust: "bg-[#ff6b5b] text-white",
};

/** The countdown ring around the token whose decision is open: one ring, the token's size. */
function TimerRing({ left, px }: { left: number | null; px: number }) {
  const stroke = 4;
  const size = px + stroke * 2 + 4;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const share = left === null ? 1 : Math.max(0, Math.min(1, left));
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 drop-shadow-[0_0_6px_rgb(247_197_72/0.55)]"
      aria-hidden
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        stroke="rgb(0 0 0 / 0.35)"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - share)}
        stroke={share < 0.25 ? "#ff6b5b" : "#f7c548"}
        className="transition-[stroke-dashoffset] duration-300 ease-linear"
      />
    </svg>
  );
}

/** One player around the table: avatar, banked total and this round's chip (F14, F15, F16). */
export function SeatToken({
  seat,
  color,
  place,
  size,
  isMe,
  inRound,
  isActing,
  timeLeft,
  eligible,
  chosen,
  viewing,
  onTap,
}: {
  seat: SeatView;
  /** The room's colour slot for this player (D34). */
  color: number;
  place: Placement;
  size: TokenSize;
  isMe: boolean;
  inRound: boolean;
  isActing: boolean;
  /** Share of the open decision's time left, while this seat is acting and online. */
  timeLeft: number | null;
  eligible: boolean;
  chosen: boolean;
  viewing: boolean;
  onTap: () => void;
}) {
  const out = seat.status !== "active";
  // Between rounds the points are already in the total, so there's no round to show.
  const chip = inRound ? roundChip(seat) : null;
  const px = AVATAR_PX[size];
  return (
    <button
      type="button"
      onClick={onTap}
      className={cn(
        "group absolute z-10 flex -translate-x-1/2 cursor-pointer flex-col items-center rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
      )}
      // The avatar's centre sits exactly on the seat's point on the rail; the plate hangs below.
      style={{ left: `${place.x}%`, top: `calc(${place.y}% - ${px / 2}px)` }}
      aria-label={`${seat.name}${isMe ? " (you)" : ""}, ${seat.total} points${chip ? `, ${chip.text} this round` : ""}${seat.status === "active" ? "" : `, ${seat.status}`}`}
    >
      <span className="relative" style={{ width: px, height: px }}>
        {eligible && (
          <span
            className={cn(
              "absolute -inset-2 rounded-full",
              chosen
                ? "ring-4 ring-[#3ccb97]"
                : "animate-pulse ring-4 ring-[#f7c548] shadow-[0_0_18px_rgb(247_197_72/0.6)]",
            )}
          />
        )}
        {!eligible && chosen && (
          <span className="absolute -inset-2 rounded-full ring-4 ring-[#3ccb97]" />
        )}
        {isActing && <TimerRing left={timeLeft} px={px} />}
        <span
          className={cn(
            "relative flex size-full items-center justify-center rounded-full font-heading font-bold text-[#1c1606] shadow-[0_3px_8px_rgb(0_0_0/0.55)] ring-2 ring-[#0b0b0e] transition-[filter] duration-300",
            AVATAR_TEXT[size],
            (out || seat.away) && "brightness-[0.55] saturate-[0.4]",
          )}
          style={{ backgroundColor: `var(--player-${(color % 7) + 1})` }}
        >
          {initials(seat.name)}
        </span>
        {seat.status === "busted" && (
          <XIcon
            className="absolute inset-0 m-auto size-[72%] text-[#ff6b5b] drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)] animate-in zoom-in-50 fade-in"
            strokeWidth={3.5}
          />
        )}
        {seat.status === "frozen" && (
          <SnowflakeIcon
            className="absolute inset-0 m-auto size-[64%] text-[#cfeaff] drop-shadow-[0_1px_3px_rgb(0_40_90/0.8)] animate-in zoom-in-50 fade-in"
            strokeWidth={2.5}
          />
        )}
        {seat.secondChance && (
          <ShieldIcon
            className="absolute -top-1 -right-1.5 size-6 rounded-full bg-[#1f9c87] p-1 text-white shadow"
            strokeWidth={2.5}
          />
        )}
        {seat.away && (
          <WifiOffIcon className="absolute -top-1 -left-1.5 size-6 rounded-full bg-[#3a3f4a] p-1 text-white shadow" />
        )}
      </span>
      <span
        className={cn(
          "relative z-[1] -mt-2.5 flex flex-col items-center rounded-xl border bg-[#0c0f16]/90 text-[#f4f7fc] shadow-[0_4px_12px_rgb(0_0_0/0.45)] backdrop-blur-sm transition-colors",
          PLATE[size].box,
          isMe
            ? "border-[#f7c548]"
            : viewing
              ? "border-[#f7c548]/60"
              : "border-white/10 group-hover:border-white/25",
        )}
      >
        <span
          className={cn(
            "truncate leading-tight font-semibold",
            PLATE[size].name,
            isMe && "text-[#f7c548]",
          )}
        >
          {isMe ? "You" : seat.name}
          {seat.away && <span className="ml-1 font-normal text-[#e8dcc0]">· away</span>}
        </span>
        <span className="flex items-center gap-1.5 leading-tight">
          <span className={cn("font-heading font-bold tabular-nums", PLATE[size].total)}>
            {seat.total}
          </span>
          {chip && (
            <span
              key={chip.tone}
              className={cn(
                "flex items-center gap-0.5 rounded-full px-1.5 text-xs leading-5 font-bold tabular-nums animate-in fade-in zoom-in-90",
                CHIP[chip.tone],
              )}
            >
              {seat.status === "stayed" && <CheckIcon className="size-3" strokeWidth={3.5} />}
              {seat.status === "frozen" && <SnowflakeIcon className="size-3" strokeWidth={3} />}
              {chip.text}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/** A seat's cards in front of them, a fan toward the middle, numbers readable; tap to see them large. */
export function SeatStack({
  seat,
  place,
  compact,
  maxWidth,
  pending,
  hidden,
  onTap,
}: {
  seat: SeatView;
  pending: BustOrBankView["pending"];
  /** Cards still in the air keep an empty place in the fan, where they will land. */
  hidden: ReadonlySet<string>;
  place: Placement;
  compact: boolean;
  /** The widest the fan may be, in px: its share of the ring (stackWidth). */
  maxWidth: number;
  onTap: () => void;
}) {
  // The card waiting in the middle isn't in the fan; one in the air has its place kept.
  const held = heldCards(seat.id, seat.line, pending).filter(
    (card) => card.id !== pending?.card.id,
  );
  if (held.length === 0) return null;
  // Numbers first, then bonus and action cards, as in the hand panel.
  const line = [
    ...held.filter((card) => card.kind === "number"),
    ...held.filter((card) => card.kind !== "number"),
  ];
  const cardPx = compact ? 22 : 28;
  // Each card shows a strip of this many px; tighter as the line grows, within maxWidth.
  const step = Math.min(
    cardPx * 0.62,
    line.length > 1 ? (maxWidth - cardPx) / (line.length - 1) : cardPx,
  );
  return (
    <button
      type="button"
      onClick={onTap}
      className={cn(
        "absolute z-[5] flex -translate-x-1/2 -translate-y-1/2 items-center rounded-md p-1 outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring/60",
        (seat.status === "busted" || seat.status === "out") && "opacity-60",
      )}
      style={{ left: `${place.stackX}%`, top: `${place.stackY}%` }}
      aria-label={`${seat.name}'s ${line.length} cards`}
    >
      {line.map((card, i) => (
        <CardFace
          key={card.id}
          card={card}
          size={compact ? "mini" : "tiny"}
          duplicate={card.id === seat.duplicateId && !hidden.has(card.id)}
          slot={card.id}
          className={cn(!hidden.has(card.id) && "animate-in fade-in duration-150")}
          style={{
            ...(i > 0 && { marginLeft: step - cardPx }),
            ...(hidden.has(card.id) && { visibility: "hidden" as const }),
          }}
        />
      ))}
    </button>
  );
}
