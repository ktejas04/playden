import type { GameSession } from "@playden/protocol";
import { describe, expect, it } from "vitest";
import {
  SPEAKING_HOLD_MS,
  SPEAKING_LEVEL,
  audioLevel,
  idleInVoice,
  peopleInCall,
  speakingNow,
  stepsOutOfVoice,
} from "../src/room/voice/voiceRules";

const session = (fields: Partial<GameSession>): GameSession => ({
  id: 1,
  phase: "playing",
  gameId: "bust-or-bank",
  config: {},
  players: [
    { id: "a", name: "Asha", left: false },
    { id: "b", name: "Ben", left: true },
  ],
  spectators: ["s"],
  banned: [],
  startsAt: null,
  result: null,
  endedEarly: false,
  ...fields,
});

describe("who steps out of the room's voice call (D72)", () => {
  it("a seated player of a no-voice game steps out once it starts", () => {
    expect(stepsOutOfVoice(session({ phase: "setup" }), undefined, "a", false)).toBe(false);
    expect(stepsOutOfVoice(session({ phase: "playing" }), undefined, "a", false)).toBe(true);
    expect(stepsOutOfVoice(session({ phase: "results" }), undefined, "a", false)).toBe(true);
  });

  it("stays out through Play again's setup, until out of the game", () => {
    expect(stepsOutOfVoice(session({ phase: "setup" }), undefined, "a", true)).toBe(true);
    expect(stepsOutOfVoice(null, undefined, "a", true)).toBe(false);
  });

  it("spectators, people outside the game and players who left keep talking", () => {
    expect(stepsOutOfVoice(session({}), undefined, "s", false)).toBe(false);
    expect(stepsOutOfVoice(session({}), undefined, "x", false)).toBe(false);
    expect(stepsOutOfVoice(session({}), undefined, "b", true)).toBe(false);
  });

  it("nobody steps out of a game that keeps the room's call", () => {
    expect(stepsOutOfVoice(session({}), "room", "a", false)).toBe(false);
  });
});

describe("audioLevel", () => {
  it("is 0 for silence and the RMS of the samples otherwise", () => {
    expect(audioLevel(new Float32Array(4))).toBe(0);
    expect(audioLevel(Float32Array.from([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5);
    expect(audioLevel(new Float32Array(0))).toBe(0);
  });

  it("puts background hiss below the speaking level and talk above it", () => {
    expect(audioLevel(Float32Array.from([0.005, -0.005]))).toBeLessThan(SPEAKING_LEVEL);
    expect(audioLevel(Float32Array.from([0.1, -0.1]))).toBeGreaterThanOrEqual(SPEAKING_LEVEL);
  });
});

describe("speakingNow", () => {
  const now = 10_000;

  it("is everyone loud within the hold, in no particular order", () => {
    const lastLoud = new Map([
      ["a", now],
      ["b", now - SPEAKING_HOLD_MS],
      ["c", now - SPEAKING_HOLD_MS - 1],
    ]);
    expect([...speakingNow(lastLoud, now)].sort()).toEqual(["a", "b"]);
  });

  it("goes quiet in a pause between sentences and lights again on the next one", () => {
    const lastLoud = new Map([["a", now]]);
    expect(speakingNow(lastLoud, now + 100).has("a")).toBe(true);
    expect(speakingNow(lastLoud, now + SPEAKING_HOLD_MS + 200).has("a")).toBe(false);
    lastLoud.set("a", now + 900);
    expect(speakingNow(lastLoud, now + 950).has("a")).toBe(true);
  });
});

describe("idleInVoice", () => {
  it("is idle alone in the call, whatever else is going on", () => {
    expect(idleInVoice({ people: 1, hidden: false, muted: false })).toBe(true);
  });

  it("is idle with the page hidden while muted", () => {
    expect(idleInVoice({ people: 3, hidden: true, muted: true })).toBe(true);
  });

  it("is not idle when someone else is there and this page is in view or talking", () => {
    expect(idleInVoice({ people: 2, hidden: false, muted: true })).toBe(false);
    expect(idleInVoice({ people: 2, hidden: true, muted: false })).toBe(false);
  });
});

describe("peopleInCall", () => {
  const me = { personId: "a", muted: true };

  it("lists each person once, however many connections they have (D75)", () => {
    const others = [
      { personId: "b", muted: true },
      { personId: "b", muted: false },
      { personId: "c", muted: true },
    ];
    expect(peopleInCall(me, others)).toEqual([
      { id: "a", muted: true },
      { id: "b", muted: false },
      { id: "c", muted: true },
    ]);
  });

  it("doesn't list this device's own leftover connection as someone else", () => {
    expect(peopleInCall(me, [{ personId: "a", muted: false }])).toEqual([{ id: "a", muted: true }]);
  });

  it("skips connections without a PlayDen id", () => {
    expect(peopleInCall(me, [{ personId: "", muted: false }])).toEqual([{ id: "a", muted: true }]);
  });
});
