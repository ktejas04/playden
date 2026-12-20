import type { GameSession } from "@playden/protocol";
import { describe, expect, it } from "vitest";
import { stepsOutOfVoice } from "../src/room/voice/voiceRules";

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
