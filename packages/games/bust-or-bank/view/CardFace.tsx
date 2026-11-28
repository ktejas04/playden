import { cn } from "@playden/ui/lib/utils";
import { LayersIcon, ShieldIcon, SnowflakeIcon } from "lucide-react";
import type { CSSProperties } from "react";
import type { Card } from "../types";
import { cardLabel } from "./labels";

/** `fill` takes its parent's width; the others are fixed. Everything inside scales with it. */
export type CardSize = "mini" | "tiny" | "sm" | "md" | "lg" | "fill";

const SIZES: Record<CardSize, string> = {
  mini: "w-[22px] rounded-[4px]",
  tiny: "w-7 rounded-[5px]",
  sm: "w-9 rounded-md",
  md: "w-12 rounded-lg",
  lg: "w-16 rounded-xl",
  fill: "w-full rounded-[clamp(6px,0.75rem,14px)]",
};

/** Ink per number, the card's own palette (F16), not the player colours. */
const INK = [
  "#5b6473",
  "#7c4dde",
  "#0b86c2",
  "#0f9468",
  "#c26a05",
  "#d8402f",
  "#c8327f",
  "#0b8a80",
  "#2c5fd6",
  "#4f8a10",
  "#b4460b",
  "#6a3fc9",
  "#a81e2b",
] as const;

const ACTION = {
  freeze: { Icon: SnowflakeIcon, bg: "linear-gradient(160deg,#7cc4f5,#3f8fd8)", short: "Freeze" },
  flipThree: { Icon: LayersIcon, bg: "linear-gradient(160deg,#ff9a7c,#e2553f)", short: "Flip 3" },
  secondChance: {
    Icon: ShieldIcon,
    bg: "linear-gradient(160deg,#55d6bf,#1f9c87)",
    short: "2nd chance",
  },
} as const;

/** One card, our own design (D17): the same shape for every card (F16). */
export function CardFace({
  card,
  size = "md",
  duplicate = false,
  className,
  style,
  slot,
}: {
  card: Card;
  size?: CardSize;
  duplicate?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Marks a card's place in a seat's fan, so a card flying in lands exactly there (F17). */
  slot?: string;
}) {
  const tag = slot ? { "data-fan-card": slot } : {};
  const detail = size !== "mini" && size !== "tiny" && size !== "sm";
  const box = cn(
    "@container relative flex aspect-[5/7] shrink-0 flex-col items-center justify-center overflow-hidden font-heading font-bold leading-none shadow-[0_1px_2px_rgb(0_0_0/0.25),0_3px_8px_rgb(0_0_0/0.18)] select-none",
    SIZES[size],
    duplicate && "outline-3 outline-offset-1 outline-destructive",
    className,
  );

  if (card.kind === "number") {
    const ink = INK[card.value] ?? INK[0];
    return (
      <div
        className={cn(box, "border border-[var(--tile-edge)]")}
        style={{
          background: "linear-gradient(165deg,#fffaf0 0%,#f3e8cc 100%)",
          color: ink,
          ...style,
        }}
        aria-label={`Number ${card.value}`}
        {...tag}
      >
        {detail && (
          <span className="absolute inset-[6%] rounded-[inherit] border border-current opacity-15" />
        )}
        <span className={cn("relative tracking-tight", detail ? "text-[56cqw]" : "text-[62cqw]")}>
          {card.value}
        </span>
      </div>
    );
  }

  if (card.kind === "modifier") {
    const label = cardLabel(card);
    return (
      <div
        className={cn(box, "border border-[var(--primary-edge)] text-[#3a2a03]")}
        style={{ background: "linear-gradient(160deg,#ffe08a 0%,#f2b628 100%)", ...style }}
        aria-label={`Modifier ${label}`}
        {...tag}
      >
        {detail && (
          <span className="absolute inset-[6%] rounded-[inherit] border border-[#3a2a03]/20" />
        )}
        <span
          className={cn(
            "relative tracking-tight",
            // The same size as a number card's numeral; three characters (+10) a little smaller.
            label.length > 2 ? "text-[42cqw]" : detail ? "text-[56cqw]" : "text-[62cqw]",
          )}
        >
          {label}
        </span>
      </div>
    );
  }

  const { Icon, bg, short } = ACTION[card.action];
  return (
    <div
      className={cn(box, "gap-[6%] border border-black/15 text-white")}
      style={{ background: bg, ...style }}
      aria-label={cardLabel(card)}
      title={cardLabel(card)}
      {...tag}
    >
      {detail && <span className="absolute inset-[6%] rounded-[inherit] border border-white/30" />}
      <Icon className="relative size-[52%]" strokeWidth={2.25} />
      {detail && size !== "md" && (
        // Only where the card is wide enough for the label to be readable (12 px and up).
        <span className="relative hidden text-[15cqw] font-semibold whitespace-nowrap @[5rem]:inline">
          {short}
        </span>
      )}
    </div>
  );
}

/** The back of a card: the draw pile and cards in flight. */
export function CardBack({ size = "md", className }: { size?: CardSize; className?: string }) {
  return (
    <div
      className={cn(
        "relative aspect-[5/7] shrink-0 overflow-hidden border border-[#1a0f09] shadow-[0_1px_2px_rgb(0_0_0/0.3),0_3px_8px_rgb(0_0_0/0.2)]",
        SIZES[size],
        className,
      )}
      style={{
        background:
          "repeating-linear-gradient(45deg,rgb(240 196 90/0.16) 0 2px,transparent 2px 7px),repeating-linear-gradient(-45deg,rgb(240 196 90/0.16) 0 2px,transparent 2px 7px),linear-gradient(160deg,#7a2e22,#4a1913)",
      }}
    >
      <span className="absolute inset-[8%] rounded-[inherit] border border-[#f0c45a]/45" />
    </div>
  );
}
