import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { RealtimeKit, RealtimeKitError, voiceCredentials } from "../src/room/voice";

const CREDENTIALS = { accountId: "acc", appId: "app", apiToken: "tok" };
const BASE = "https://api.cloudflare.com/client/v4/accounts/acc/realtime/kit/app";

interface Call {
  url: string;
  body: unknown;
  auth: string | null;
}

/** A RealtimeKit that answers from a list and records what it was asked. */
function fakeKit(...answers: Response[]) {
  const calls: Call[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body)),
      auth: headers.get("authorization"),
    });
    const answer = answers.shift();
    if (!answer) throw new Error("Unexpected RealtimeKit call");
    return answer;
  };
  return { kit: new RealtimeKit(CREDENTIALS, fetcher), calls };
}

const ok = (data: unknown, status = 200) => Response.json({ success: true, data }, { status });

describe("voiceCredentials", () => {
  it("needs all three RealtimeKit values", () => {
    expect(voiceCredentials({ ...env, REALTIMEKIT_API_TOKEN: undefined })).toBeNull();
    expect(voiceCredentials({ ...env, REALTIMEKIT_APP_ID: "" })).toBeNull();
    expect(voiceCredentials(env)).toEqual({
      accountId: "test-account",
      appId: "test-app",
      apiToken: "test-token",
    });
  });
});

describe("RealtimeKit API", () => {
  it("creates a meeting and returns its id", async () => {
    const { kit, calls } = fakeKit(ok({ id: "m1", status: "ACTIVE" }, 201));
    expect(await kit.createMeeting("PlayDen ABCD")).toBe("m1");
    expect(calls).toEqual([
      { url: `${BASE}/meetings`, body: { title: "PlayDen ABCD" }, auth: "Bearer tok" },
    ]);
  });

  it("adds a participant with the preset and the PlayDen id", async () => {
    const { kit, calls } = fakeKit(ok({ id: "p1", token: "t1" }, 201));
    const added = await kit.addParticipant("m1", {
      personId: "u1",
      name: "Asha",
      presetName: "player",
    });
    expect(added).toEqual({ participantId: "p1", token: "t1" });
    expect(calls[0]?.url).toBe(`${BASE}/meetings/m1/participants`);
    expect(calls[0]?.body).toEqual({
      custom_participant_id: "u1",
      name: "Asha",
      preset_name: "player",
    });
  });

  it("refreshes a token, or answers null for a participant it no longer knows", async () => {
    const { kit, calls } = fakeKit(ok({ token: "t2" }), new Response(null, { status: 404 }));
    expect(await kit.refreshToken("m1", "p1")).toBe("t2");
    expect(calls[0]?.url).toBe(`${BASE}/meetings/m1/participants/p1/token`);
    expect(await kit.refreshToken("m1", "gone")).toBeNull();
  });

  it("marks a meeting inactive", async () => {
    const calls: { url: string; method?: string; body: unknown }[] = [];
    const kit = new RealtimeKit(CREDENTIALS, async (input, init) => {
      calls.push({
        url: String(input),
        method: init?.method,
        body: JSON.parse(String(init?.body)),
      });
      return ok({ id: "m1", status: "INACTIVE" });
    });
    await kit.deactivateMeeting("m1");
    expect(calls).toEqual([
      { url: `${BASE}/meetings/m1`, method: "PATCH", body: { status: "INACTIVE" } },
    ]);
  });

  it("kicks every connection of a participant, and takes no live call as done", async () => {
    const { kit, calls } = fakeKit(
      ok({ action: "kick", participants: [{ id: "p1" }] }),
      new Response(null, { status: 404 }),
    );
    await kit.kick("m1", "p1");
    expect(calls[0]?.url).toBe(`${BASE}/meetings/m1/active-session/kick`);
    expect(calls[0]?.body).toEqual({ participant_ids: ["p1"] });
    await expect(kit.kick("m1", "p1")).resolves.toBeUndefined();
  });

  it("fails on an error answer or an unexpected shape", async () => {
    const { kit } = fakeKit(new Response("no", { status: 401 }), ok({ nothing: true }));
    await expect(kit.createMeeting("x")).rejects.toBeInstanceOf(RealtimeKitError);
    await expect(kit.createMeeting("x")).rejects.toThrow();
  });
});
