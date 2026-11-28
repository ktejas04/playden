import { Button } from "@playden/ui/components/button";
import { cn } from "@playden/ui/lib/utils";
import { BanIcon, CheckIcon, HandIcon, HourglassIcon, PlayIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { BustOrBankMove, BustOrBankView } from "../types";
import { cardLabel, clock, eventText } from "./labels";

/** A thin bar showing the open decision's time left. */
function TimeBar({ view, now }: { view: BustOrBankView; now: number }) {
  if (view.turnEndsAt === null) return null;
  const full = view.turnSeconds * 1000;
  const left = Math.min(full, Math.max(0, view.turnEndsAt - now));
  const share = left / full;
  return (
    <div
      className="flex items-center gap-2.5"
      aria-label={`${Math.ceil(left / 1000)} seconds left`}
    >
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/10">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-linear",
            share < 0.25 ? "bg-destructive" : "bg-primary",
          )}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <span
        className={cn(
          "w-11 text-right font-heading text-base font-bold tabular-nums",
          share < 0.25 && "text-destructive",
        )}
      >
        {clock(left)}
      </span>
    </div>
  );
}

/**
 * Where the buttons sit: at the bottom of the hand rail on a PC (`rail`); between the table and
 * the hand on a phone, so your seat, the buttons and your cards share one screen.
 */
function Frame({
  rail,
  log,
  children,
}: {
  rail: boolean;
  /** Phone only: the last move and the piles, which the small table has no room for. */
  log?: ReactNode;
  children: ReactNode;
}) {
  if (rail) return <div className="flex flex-col gap-3 border-t pt-3">{children}</div>;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-2xl border bg-card p-3 shadow-[0_8px_24px_rgb(0_0_0/0.25)]">
      {log}
      {children}
    </div>
  );
}

/**
 * Hit and Stay on your turn, confirming a chosen player, the host's options for an away
 * player, or the spectator's note (F15, F16). Sketch Battle's button sizes.
 */
export function ActionBar({
  view,
  me,
  now,
  rail,
  tight = false,
  revealing = false,
  isHost,
  chosen,
  nameOf,
  sendMove,
  onBan,
  onClearChoice,
}: {
  view: BustOrBankView;
  me: string;
  now: number;
  rail: boolean;
  /** A short rail: one size smaller buttons and no keys hint. */
  tight?: boolean;
  /** A card is being revealed in the middle: nobody's buttons are live yet (F17). */
  revealing?: boolean;
  isHost: boolean;
  chosen: string | null;
  nameOf: (id: string) => string;
  sendMove: (move: BustOrBankMove) => void;
  onBan?: (playerId: string) => void;
  onClearChoice: () => void;
}) {
  if (view.phase !== "round") return null;
  const latest = view.log.at(-1);
  const last = latest ? eventText(latest, nameOf) : null;
  const log = (
    <p className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
      <span className="min-w-0 truncate">{last}</span>
      <span className="shrink-0 tabular-nums">
        Deck {view.deckCount} · Discard {view.discardCount}
      </span>
    </p>
  );
  const waiting = view.waiting;
  if (waiting?.hostPrompt && isHost) {
    return (
      <Frame rail={rail} log={log}>
        <p className="font-heading text-lg leading-tight font-bold">
          {nameOf(waiting.player)} has been away {clock(now - waiting.since)}
        </p>
        <div className={cn("grid gap-2", rail ? "grid-cols-1" : "grid-cols-3")}>
          <Button
            size="lg"
            variant="outline"
            onClick={() => sendMove({ type: "away", choice: "wait" })}
          >
            <HourglassIcon /> {rail ? "Keep waiting" : "Wait"}
          </Button>
          <Button size="lg" onClick={() => sendMove({ type: "away", choice: "play" })}>
            <PlayIcon /> {rail ? "Play for them" : "Play"}
          </Button>
          <Button
            size="lg"
            variant="destructive"
            disabled={!onBan}
            onClick={() => onBan?.(waiting.player)}
          >
            <BanIcon /> Ban
          </Button>
        </div>
      </Frame>
    );
  }
  if (me === "spectator") {
    return (
      <p className="mt-3 text-center text-base text-muted-foreground">
        Spectating · you can join the next game
      </p>
    );
  }
  // While a card is still being revealed, nobody's buttons are live yet (F17).
  const early = now < view.actsFrom || revealing;
  const pending = view.pending;
  if (pending?.by === me && !early) {
    const verb = pending.kind === "give" ? "Give to" : `${cardLabel(pending.card)} on`;
    return (
      <Frame rail={rail} log={log}>
        <p className="font-heading text-lg leading-tight font-bold">
          {pending.kind === "give"
            ? "Spare Second Chance: give it to a player"
            : `You drew ${cardLabel(pending.card)}: choose a player`}
        </p>
        <TimeBar view={view} now={now} />
        {chosen ? (
          <div className={cn("flex gap-2", rail ? "flex-col-reverse" : "flex-row")}>
            <Button
              size={rail ? "lg" : "xl"}
              variant="outline"
              className={cn(!rail && "flex-1")}
              onClick={onClearChoice}
            >
              Change
            </Button>
            <Button
              size={tight ? "lg" : "xl"}
              className={cn("min-w-0", !rail && "flex-[2]")}
              disabled={early}
              onClick={() =>
                sendMove(
                  pending.kind === "give"
                    ? { type: "give", playerId: chosen }
                    : { type: "target", playerId: chosen },
                )
              }
            >
              <CheckIcon />
              <span className="truncate">
                {verb} {chosen === me ? "you" : nameOf(chosen)}
              </span>
            </Button>
          </div>
        ) : (
          <p className="flex h-14 items-center justify-center rounded-xl border-2 border-dashed border-primary/40 text-base font-semibold text-muted-foreground">
            Tap a glowing player on the table
          </p>
        )}
      </Frame>
    );
  }
  if (view.turn === me && !early) {
    const mine = view.seats.find((seat) => seat.id === me);
    const canStay = (mine?.line.length ?? 0) > 0;
    return (
      <Frame rail={rail} log={log}>
        <TimeBar view={view} now={now} />
        <div className="grid grid-cols-2 gap-2">
          <Button
            size={tight ? "lg" : "xl"}
            disabled={early}
            onClick={() => sendMove({ type: "hit" })}
          >
            <PlusIcon /> Hit
          </Button>
          <Button
            size={tight ? "lg" : "xl"}
            variant="secondary"
            disabled={early || !canStay}
            onClick={() => sendMove({ type: "stay" })}
          >
            <HandIcon /> Stay
          </Button>
        </div>
        {rail && !tight && (
          <p className="text-center text-sm text-muted-foreground">Keys: H to hit, S to stay</p>
        )}
      </Frame>
    );
  }
  // Off your turn the buttons stay, greyed, so nothing jumps when your turn comes.
  const acting = pending?.by ?? view.turn;
  return (
    <Frame rail={rail} log={log}>
      <p className="font-heading text-lg leading-tight font-bold text-muted-foreground">
        {waiting
          ? `Waiting for ${nameOf(waiting.player)}…`
          : early
            ? [...view.log].reverse().find((entry) => entry.kind === "draw")?.via === "deal"
              ? "Dealing…"
              : "Revealing the card…"
            : acting
              ? `${nameOf(acting)} is deciding`
              : "Dealing…"}
      </p>
      {!early && <TimeBar view={view} now={now} />}
      <div className="grid grid-cols-2 gap-2 opacity-40" aria-hidden>
        <Button size={tight ? "lg" : "xl"} disabled tabIndex={-1}>
          <PlusIcon /> Hit
        </Button>
        <Button size={tight ? "lg" : "xl"} variant="secondary" disabled tabIndex={-1}>
          <HandIcon /> Stay
        </Button>
      </div>
    </Frame>
  );
}
