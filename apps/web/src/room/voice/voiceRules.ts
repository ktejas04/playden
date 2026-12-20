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

/** Loudness (RMS of samples in -1…1) from which someone counts as talking; hiss sits under ~0.01. */
export const SPEAKING_LEVEL = 0.02;
/** Still lit this long after the last loud moment: covers gaps between words, not between sentences. */
export const SPEAKING_HOLD_MS = 300;
/** How often everyone's loudness is read. */
export const SPEAKING_CHECK_MS = 100;

/** Root mean square of one block of audio samples. */
export function audioLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / samples.length);
}

/** Who is speaking at `now`, from when each person was last at the speaking level. */
export function speakingNow(lastLoud: ReadonlyMap<string, number>, now: number): Set<string> {
  const speaking = new Set<string>();
  for (const [id, at] of lastLoud) if (now - at <= SPEAKING_HOLD_MS) speaking.add(id);
  return speaking;
}

/**
 * After Mute, the mic keeps sending this long: a phone's voice reaches others ~0.8 s late
 * (capture, noise suppression, network), and turning the mic off at once loses those last words.
 */
export const MUTE_TAIL_MS = 800;

/** Idle in the call this long and the device leaves voice on its own, to save minutes (D74). */
export const IDLE_LEAVE_MS = 10 * 60_000;

/** In the call for nothing (D74): alone in it, or muted with the page out of view. */
export function idleInVoice(state: { people: number; hidden: boolean; muted: boolean }): boolean {
  return state.people <= 1 || (state.hidden && state.muted);
}

/** One connection in the call: a person may have several while a killed app's one lingers. */
export interface CallConnection {
  personId: string;
  muted: boolean;
}

/**
 * Everyone in the call, each once (D75): this device first, then others in order of arrival,
 * unmuted if any of their connections is. Leftovers of this device's own person are left out.
 */
export function peopleInCall(
  self: CallConnection,
  others: CallConnection[],
): { id: string; muted: boolean }[] {
  const people = new Map<string, boolean>([[self.personId, self.muted]]);
  for (const { personId, muted } of others) {
    if (!personId || personId === self.personId) continue;
    people.set(personId, (people.get(personId) ?? true) && muted);
  }
  return [...people].map(([id, muted]) => ({ id, muted }));
}

/** A device dropped from the call (kicked, or its connection died) rejoins after this (D75). */
export const REJOIN_DELAY_MS = 3_000;
/** Dropped again this soon after rejoining on its own: give up until Join voice, not loop. */
export const REJOIN_GIVE_UP_MS = 60_000;
