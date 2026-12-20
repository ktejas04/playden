import { runDurableObjectAlarm } from "cloudflare:test";
import type { ServerMessage } from "@playden/protocol";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connect, createRoom, member, roomStub, settle } from "./roomKit";

/** A room's voice call over real sockets (043), with RealtimeKit's API stubbed. */

const isVoice = (m: ServerMessage) => m.type === "voice.token" || m.type === "voice.failed";

/** Answers RealtimeKit calls like the real API: one meeting, numbered participants and tokens. */
function stubRealtimeKit() {
  const paths: string[] = [];
  let participants = 0;
  let tokens = 0;
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://api.cloudflare.com/")) return realFetch(input, init);
    const path = url.replace(/^.*\/realtime\/kit\/test-app/, "");
    paths.push(init?.method === "PATCH" ? `PATCH ${path}` : path);
    if (init?.method === "PATCH") return Response.json({ data: { id: "meeting-1" } });
    if (path === "/meetings") return Response.json({ data: { id: "meeting-1" } }, { status: 201 });
    if (path.endsWith("/active-session/kick")) return Response.json({ data: { action: "kick" } });
    if (path.endsWith("/token")) return Response.json({ data: { token: `fresh-${++tokens}` } });
    participants += 1;
    return Response.json(
      { data: { id: `participant-${participants}`, token: `token-${participants}` } },
      { status: 201 },
    );
  });
  return paths;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("room voice (D70)", () => {
  it("creates one meeting for the room and gives each person a token", async () => {
    const paths = stubRealtimeKit();
    const asha = await member("voice-asha", "Asha");
    const ben = await member("voice-ben", "Ben");
    const code = await createRoom(asha.cookie);
    const a = await connect(code, asha.cookie);
    const b = await connect(code, ben.cookie);

    a.send({ type: "voice.join" });
    b.send({ type: "voice.join" });
    expect(await a.next(isVoice)).toEqual({ type: "voice.token", token: "token-1" });
    expect(await b.next(isVoice)).toEqual({ type: "voice.token", token: "token-2" });
    expect(paths).toEqual([
      "/meetings",
      "/meetings/meeting-1/participants",
      "/meetings/meeting-1/participants",
    ]);
  });

  it("someone joining again keeps their participant and gets a fresh token", async () => {
    const paths = stubRealtimeKit();
    const asha = await member("voice-again", "Asha");
    const code = await createRoom(asha.cookie);
    const first = await connect(code, asha.cookie);
    first.send({ type: "voice.join" });
    expect(await first.next(isVoice)).toEqual({ type: "voice.token", token: "token-1" });

    // A new connection (a reload), so the repeat guard doesn't apply.
    const second = await connect(code, asha.cookie);
    second.send({ type: "voice.join" });
    expect(await second.next(isVoice)).toEqual({ type: "voice.token", token: "fresh-1" });
    // No kick before the token: a late kick could hit the new connection (D75).
    expect(paths.at(-1)).toBe("/meetings/meeting-1/participants/participant-1/token");
    expect(paths).not.toContain("/meetings/meeting-1/active-session/kick");
  });

  it("takes someone out of the call when they say they left voice (D75)", async () => {
    const paths = stubRealtimeKit();
    const asha = await member("voice-leave", "Asha");
    const code = await createRoom(asha.cookie);
    const a = await connect(code, asha.cookie);
    a.send({ type: "voice.join" });
    await a.next(isVoice);
    a.send({ type: "voice.leave" });
    await settle();
    expect(paths.at(-1)).toBe("/meetings/meeting-1/active-session/kick");
  });

  it("takes someone out of the call when their connection drops (D75)", async () => {
    const paths = stubRealtimeKit();
    const asha = await member("voice-away", "Asha");
    const ben = await member("voice-away-ben", "Ben");
    const code = await createRoom(asha.cookie);
    const a = await connect(code, asha.cookie);
    const b = await connect(code, ben.cookie);
    b.send({ type: "voice.join" });
    await b.next(isVoice);
    b.ws.close(1001);
    await settle();
    expect(paths.at(-1)).toBe("/meetings/meeting-1/active-session/kick");
    a.ws.close(1000);
  });

  it("marks the meeting inactive when the room closes (D72)", async () => {
    const paths = stubRealtimeKit();
    const asha = await member("voice-close", "Asha");
    const code = await createRoom(asha.cookie);
    const a = await connect(code, asha.cookie);
    a.send({ type: "voice.join" });
    await a.next(isVoice);
    a.ws.close(1000);
    await settle();

    expect(await runDurableObjectAlarm(roomStub(code))).toBe(true);
    expect(paths.at(-1)).toBe("PATCH /meetings/meeting-1");
  });

  it("answers voice.failed when RealtimeKit is down", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("down", { status: 503 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const asha = await member("voice-down", "Asha");
    const code = await createRoom(asha.cookie);
    const a = await connect(code, asha.cookie);
    a.send({ type: "voice.join" });
    expect(await a.next(isVoice)).toEqual({
      type: "voice.failed",
      reason: "Voice couldn't start. Try again",
    });
  });
});
