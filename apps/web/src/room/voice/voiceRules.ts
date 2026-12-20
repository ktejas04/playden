import type { GameDefinition } from "@playden/engine";
import type { GameSession } from "@playden/protocol";

type GameVoice = GameDefinition<unknown, unknown, unknown, unknown>["voice"];

/**
 * Whether this person is out of the room's voice call (D72): seated in a game that needs no
 * talking, from Start until they leave the game or the room goes back to idle (`wasOut` keeps
 * them out through Play again's setup). Spectators and everyone else stay in.
 */
export function stepsOutOfVoice(
  session: GameSession | null,
  gameVoice: GameVoice,
  personId: string,
  wasOut: boolean,
): boolean {
  const seated = session?.players.some((p) => p.id === personId && !p.left) ?? false;
  if (!session || !seated || gameVoice === "room") return false;
  return wasOut || session.phase !== "setup";
}
