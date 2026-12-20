import type { BustOrBankView } from "@playden/game-bust-or-bank";
import type { ServerMessage } from "@playden/protocol";
import { describe, expect, it } from "vitest";
import { connect, createRoom, member, settle, snapshotWith } from "./roomKit";

/** Flip 7 (id bust-or-bank) through a real room and real sockets (039, 040). */

type Socket = Awaited<ReturnType<typeof connect>>;

interface Player {
  id: string;
  name: string;
  ws: Socket;
  view: BustOrBankView | null;
  errors: string[];
}

function follow(player: Player): void {
  player.ws.ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data as string) as ServerMessage;
    if (message.type === "game.view") player.view = message.view as BustOrBankView;
    if (message.type === "error") player.errors.push(message.reason);
  });
}

async function until(check: () => boolean, what: string, ms = 6_000): Promise<void> {
  // By the clock, not by tries: on a busy CI machine each try takes longer than 10 ms.
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

/** Asha (host), Ben and Chi playing round 1. */
async function playing(prefix: string) {
  const names = ["Asha", "Ben", "Chi"];
  const accounts = await Promise.all(names.map((name) => member(`${prefix}-${name}`, name)));
  const code = await createRoom(accounts[0]?.cookie ?? "");
  const people: Player[] = [];
  for (const [index, account] of accounts.entries()) {
    const ws = await connect(code, account.cookie);
    await ws.next(snapshotWith(index + 1));
    const player: Player = {
      id: account.user.id,
      name: names[index] ?? "",
      ws,
      view: null,
      errors: [],
    };
    follow(player);
    people.push(player);
  }
  const [asha, ben, chi] = people as [Player, Player, Player];
  asha.ws.send({ type: "game.pick", gameId: "bust-or-bank" });
  await settle();
  for (const p of [ben, chi]) {
    p.ws.send({ type: "game.join" });
    await settle();
  }
  asha.ws.send({ type: "game.start" });
  await until(() => people.every((p) => p.view?.phase === "round"), "round 1");
  return { people, asha, ben, chi };
}

const close = (people: Player[]) => people.forEach((p) => p.ws.ws.close(1000));

describe("Flip 7 in a room", () => {
  it("deals everyone a card and takes the turn player's Hit", async () => {
    const { people } = await playing("f7-hit");
    // The deal is paced card by card (spec 13), so round 1 can start before it finishes,
    // and the whole test can outlast the default 5 s. A dealt action card (Freeze, Flip Three)
    // pauses the deal until its player picks a target, so an open choice counts as dealt too.
    const dealt = () => {
      const view = people[0]?.view;
      if (!view) return false;
      if (view.pending) return true;
      return view.seats.every((seat) => seat.line.length >= 1 || seat.status !== "active");
    };
    await until(dealt, "everyone dealt a card", 15_000);
    const view = people[0]?.view;
    const turnId = view?.turn ?? view?.pending?.by;
    const mover = people.find((p) => p.id === turnId);
    if (!mover?.view) throw new Error("No one to move");
    const before = mover.view.seats.find((s) => s.id === mover.id)?.line.length ?? 0;
    const seen = mover.view.log.at(-1)?.seq ?? 0;
    // Moves wait until the dealt cards have played out; early ones are dropped quietly.
    await until(
      () => {
        if ((mover.view?.log.at(-1)?.seq ?? 0) > seen) return true;
        mover.ws.send({
          type: "move",
          move: mover.view?.pending ? { type: "target", playerId: mover.id } : { type: "hit" },
        });
        return false;
        // A dealt Flip Three plays three revealed cards first (F17), so allow for it under load.
      },
      "the move to land",
      15_000,
    );
    const after = mover.view.seats.find((s) => s.id === mover.id)?.line.length ?? 0;
    expect(after > before || mover.view.phase !== "round" || mover.view.pending !== null).toBe(
      true,
    );
    expect(mover.errors).toEqual([]);
    close(people);
  }, 30_000);

  it("tells the game who the host is: only the host reaches the away options", async () => {
    const { people, asha, ben } = await playing("f7-host");
    ben.ws.send({ type: "move", move: { type: "away", choice: "play" } });
    await until(() => ben.errors.length > 0, "Ben's refusal");
    expect(ben.errors).toEqual(["Only the host can decide"]);
    asha.ws.send({ type: "move", move: { type: "away", choice: "play" } });
    await until(() => asha.errors.length > 0, "Asha's refusal");
    expect(asha.errors).toEqual(["Nobody needs deciding for right now"]);
    close(people);
  });
});
