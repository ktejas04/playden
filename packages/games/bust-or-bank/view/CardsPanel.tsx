import { Button } from "@playden/ui/components/button";
import { cn } from "@playden/ui/lib/utils";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { FLIP_7_COUNT } from "../config";
import type { BustOrBankView, SeatView } from "../types";
import { CardFace } from "./CardFace";
import { heldCards } from "./hand";
import { roundChip, statusLabel } from "./labels";
import { handColumns } from "./layout";
import { useBoxSize } from "./useBoxWidth";

const TONE_TEXT = {
  risk: "text-warning",
  banked: "text-success",
  bust: "text-destructive",
} as const;

/** Room the two section labels take inside the card area, in px. */
const SECTION_LABELS_PX = 48;

function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex shrink-0 items-baseline gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-muted/50 px-3 py-1.5">
      <span className="text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
        {label}
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="font-heading text-xl leading-none font-bold tabular-nums">{children}</span>
      </span>
    </div>
  );
}

/**
 * One player's hand, large (F16): seven number slots (the Flip 7 progress), then the bonus and
 * action cards in the same card shape, then Total score and This round. Yours by default; tap
 * another player on the table to see theirs. On a PC it's the rail beside the table, with the
 * turn's buttons as `footer`.
 */
export function CardsPanel({
  seat,
  isMe,
  inRound,
  rail,
  pending,
  hidden,
  tight = false,
  onBack,
  footer,
}: {
  seat: SeatView;
  isMe: boolean;
  /** Between rounds the lines are cleared, so there's no round status to show. */
  inRound: boolean;
  /** Beside the table (PC): four cards a row, full height. Below it (phone): seven a row. */
  rail: boolean;
  /** The open choice, so an action card shows while its drawer picks a target. */
  pending: BustOrBankView["pending"];
  /** Cards still in the air: they join the hand when they land (F17). */
  hidden: ReadonlySet<string>;
  /** A short rail: no section labels, the numbers count goes in the header instead. */
  tight?: boolean;
  /** Back to your own cards, when looking at someone else's. */
  onBack?: () => void;
  footer?: ReactNode;
}) {
  const held = heldCards(seat.id, seat.line, pending).filter((card) => !hidden.has(card.id));
  const numbers = held.filter((card) => card.kind === "number");
  const others = held.filter((card) => card.kind !== "number");
  const slots = Math.max(FLIP_7_COUNT, numbers.length);
  const label = inRound ? statusLabel(seat.status) : null;
  const chip = inRound ? roundChip(seat) : null;
  const [areaRef, area] = useBoxSize<HTMLDivElement>();
  const gap = rail ? 10 : 6;
  // Rail: the largest cards whose rows fit, always keeping a row for bonus cards, so the size
  // never changes when one arrives. Below the table: seven a row.
  const cols = rail
    ? handColumns(
        area.width,
        area.height - (tight ? 0 : SECTION_LABELS_PX),
        slots,
        Math.max(1, others.length),
        gap,
      )
    : 7;
  const cardHeight = ((area.width - gap * (cols - 1)) / cols) * 1.4;
  const gridStyle = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap };

  return (
    <section
      className={cn(
        "flex min-h-0 flex-col gap-3 rounded-2xl border bg-card p-3 sm:p-4",
        rail && "h-full",
      )}
      aria-label={`${seat.name}'s cards`}
    >
      <header className="flex min-h-9 items-center gap-2">
        {onBack && (
          <Button variant="ghost" size="icon-sm" onClick={onBack} aria-label="My cards">
            <ArrowLeftIcon />
          </Button>
        )}
        <h2 className="min-w-0 flex-1 truncate font-heading text-lg font-bold">
          {isMe ? "Your cards" : `${seat.name}'s cards`}
          {tight && (
            <span className="ml-2 font-sans text-sm font-semibold text-muted-foreground tabular-nums">
              {seat.uniques}/{FLIP_7_COUNT} numbers
            </span>
          )}
        </h2>
        {label && (
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-sm font-semibold",
              chip ? TONE_TEXT[chip.tone] : "text-muted-foreground",
            )}
          >
            {label}
          </span>
        )}
      </header>

      <div ref={areaRef} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        <SectionLabel className={cn(tight && "hidden")}>
          Numbers
          <span className="font-heading text-foreground tabular-nums">
            {seat.uniques}/{FLIP_7_COUNT}
          </span>
          <span className="font-normal normal-case">for a Flip 7</span>
        </SectionLabel>
        <div
          className="grid"
          style={gridStyle}
          aria-label={`${seat.uniques} of ${FLIP_7_COUNT} numbers`}
        >
          {Array.from({ length: slots }, (_, i) => {
            const card = numbers[i];
            return card ? (
              <CardFace
                key={card.id}
                card={card}
                size="fill"
                duplicate={card.id === seat.duplicateId}
                className="animate-in fade-in zoom-in-90 duration-300"
              />
            ) : (
              <div
                key={`slot-${i}`}
                className="flex aspect-[5/7] items-center justify-center rounded-[clamp(6px,0.75rem,14px)] border-2 border-dashed border-foreground/12 font-heading text-sm font-bold text-foreground/20"
              >
                {i + 1}
              </div>
            );
          })}
        </div>
        <SectionLabel className={cn("mt-1.5", tight && "hidden")}>
          Bonus and action cards
        </SectionLabel>
        {others.length > 0 ? (
          <div className="grid" style={gridStyle}>
            {others.map((card) => (
              <CardFace
                key={card.id}
                card={card}
                size="fill"
                className="animate-in fade-in zoom-in-90 duration-300"
              />
            ))}
          </div>
        ) : (
          <p
            className="flex min-h-12 shrink-0 items-center justify-center rounded-[clamp(6px,0.75rem,14px)] border-2 border-dashed border-foreground/12 px-3 text-center text-sm text-muted-foreground"
            style={{ height: area.width > 0 ? cardHeight : undefined }}
          >
            {tight ? "Bonus cards go here" : "None yet: +2 to +10, ×2 and actions go here"}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Total score">{seat.total}</Stat>
        <Stat label="This round">
          <span className={chip ? TONE_TEXT[chip.tone] : "text-muted-foreground"}>
            {chip ? chip.text : "0"}
          </span>
        </Stat>
      </div>
      {footer}
    </section>
  );
}
