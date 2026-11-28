import type { GameViewProps } from "@playden/engine";
import { useFitHeight } from "@playden/ui/lib/useFitHeight";
import { cn } from "@playden/ui/lib/utils";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BustOrBankMove, BustOrBankView } from "../types";
import { ActionBar } from "./ActionBar";
import { CardsPanel } from "./CardsPanel";
import { SummaryDialog } from "./Summary";
import { Table } from "./Table";
import { useBoxSize, useMedia } from "./useBoxWidth";
import { asRoundEnded } from "./roundEnd";
import { useFlights } from "./useFlights";
import { useNow } from "./useNow";

/** The hand rail beside the table on a PC, in px, and the gap between them. */
const RAIL_PX = 352;
/** The rail grows into spare width up to this, for bigger cards. */
const RAIL_MAX_PX = 460;
const GAP_PX = 20;
/** Room under the board for the game panel's padding and margin. */
const BELOW_PX = 44;
/** The smallest a table gets on a PC before the page scrolls instead. */
const MIN_TABLE_PX = 420;

const playerSlot = (id: string) => [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 7;

export { BustOrBankSettings } from "./settings";

/** A beat after the last card lands before the round summary opens, so the landing is seen. */
const SETTLE_MS = 600;

/** True once `still` has held for `SETTLE_MS`. */
function useSettled(still: boolean): boolean {
  const [settled, setSettled] = useState(still);
  useEffect(() => {
    if (!still) {
      setSettled(false);
      return;
    }
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [still]);
  return settled;
}

/** Flip 7's screen: the round table, a cards panel, and the docked action bar (spec 14). */
export function BustOrBankScreen({
  view: live,
  me,
  sendMove,
  serverNow,
  isHost = false,
  onBan,
  colorOf = playerSlot,
}: GameViewProps<BustOrBankView, BustOrBankMove>) {
  const now = useNow(serverNow, live.phase !== "over");
  const air = useFlights(live);
  // Until the round's last card has landed, the table shows the round as it ended (F17).
  const view = air.flying.length > 0 ? asRoundEnded(live) : live;
  const settled = useSettled(air.flying.length === 0);
  const names = useMemo(() => new Map(view.seats.map((s) => [s.id, s.name])), [view.seats]);
  const nameOf = useCallback((id: string) => names.get(id) ?? "Someone", [names]);
  const seated = view.seats.some((s) => s.id === me);
  const home = seated ? me : (view.turn ?? view.seats[0]?.id ?? null);

  const [viewing, setViewing] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = viewing ?? home;
  const myTurn = view.phase === "round" && view.turn === me;
  const myChoice = view.phase === "round" && view.pending?.by === me ? view.pending : null;

  // A new decision starts fresh: your own cards on your turn, no player picked yet.
  const decisionKey = `${view.phase}:${view.turn ?? ""}:${view.pending?.card.id ?? ""}:${view.log.at(-1)?.seq ?? 0}`;
  useEffect(() => setChosen(null), [decisionKey]);
  useEffect(() => {
    if (myTurn || myChoice) setViewing(null);
  }, [myTurn, myChoice]);
  useEffect(() => {
    if (myTurn || myChoice) navigator.vibrate?.(40);
  }, [myTurn, myChoice]);

  useEffect(() => {
    if (!myTurn) return;
    const onKey = (event: KeyboardEvent) => {
      const { target } = event;
      const typing =
        target instanceof Element && target.closest("input, textarea, [contenteditable]");
      if (typing || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (serverNow() < view.actsFrom) return;
      if (event.key === "h" || event.key === "H") sendMove({ type: "hit" });
      if (event.key === "s" || event.key === "S") sendMove({ type: "stay" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [myTurn, sendMove, serverNow, view.actsFrom]);

  const onSeat = (id: string) => {
    if (myChoice?.eligible.includes(id)) setChosen(id);
    else setViewing(id === home ? null : id);
  };
  const shownSeat = view.seats.find((s) => s.id === shown);
  const rail = useMedia("(min-width: 1024px)");
  const [boxRef, { width }] = useBoxSize<HTMLDivElement>();
  const [fitRef, height] = useFitHeight<HTMLDivElement>(BELOW_PX);
  // PC: as large as the height left allows, beside the rail. Phone: the full width.
  const side = rail
    ? Math.max(MIN_TABLE_PX, Math.min(width - RAIL_PX - GAP_PX, height ?? 0))
    : Math.min(width, 640);
  const railWidth = Math.min(RAIL_MAX_PX, Math.max(RAIL_PX, width - side - GAP_PX));

  // At game over the platform's results are the whole end screen (F16).
  if (view.phase === "over") return null;

  const actions = (
    <ActionBar
      view={view}
      me={me}
      now={now}
      rail={rail}
      tight={rail && side < 520}
      revealing={air.revealing}
      isHost={isHost}
      chosen={chosen}
      nameOf={nameOf}
      sendMove={sendMove}
      onBan={onBan}
      onClearChoice={() => setChosen(null)}
    />
  );

  return (
    <div ref={fitRef} className="-mx-3 flex flex-1 flex-col sm:mx-0">
      <div
        ref={boxRef}
        className={cn(
          "flex",
          rail ? "flex-row items-start justify-center" : "flex-col items-center gap-3",
        )}
        style={{ gap: rail ? GAP_PX : undefined }}
      >
        {width > 0 && (
          <Table
            view={view}
            me={me}
            now={now}
            side={side}
            viewing={shown}
            chosen={chosen}
            colorOf={colorOf}
            air={air}
            onSeat={onSeat}
          />
        )}
        {!rail && actions}
        {shownSeat && (
          <div
            className={cn(rail ? "shrink-0" : "w-full")}
            style={rail ? { width: railWidth, height: side } : undefined}
          >
            <CardsPanel
              seat={air.beforeLanding(shownSeat)}
              isMe={shownSeat.id === me}
              inRound={view.phase === "round"}
              rail={rail}
              pending={view.phase === "round" ? view.pending : null}
              hidden={air.hidden}
              tight={rail && side < 520}
              onBack={viewing && shownSeat.id !== home ? () => setViewing(null) : undefined}
              footer={rail ? actions : undefined}
            />
          </div>
        )}
      </div>
      {/* The round's last card is revealed before its summary opens. */}
      {settled && (
        <SummaryDialog view={live} me={me} now={now} nameOf={nameOf} sendMove={sendMove} />
      )}
    </div>
  );
}
