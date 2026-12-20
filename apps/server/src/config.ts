export const SESSION_DAYS = 30;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** A room with nobody in it (or nobody ever joined) closes after this long. */
export const ROOM_EMPTY_CLOSE_MS = 60_000;

/** The close delay, or the `ROOM_EMPTY_CLOSE_MS` env override (set in .dev.vars to test it quickly). */
export function roomEmptyCloseMs(override: string | undefined): number {
  const ms = Number(override);
  return Number.isInteger(ms) && ms > 0 ? ms : ROOM_EMPTY_CLOSE_MS;
}
/**
 * How long someone whose connection dropped stays in the room as "away" before they count as
 * gone (host passes on, a setup seat is freed). A player mid-game keeps their seat regardless.
 */
export const AWAY_GRACE_MS = 60_000;
/**
 * Game moves allowed per player connection: a burst, then this many a second. Faster moves
 * are dropped quietly. Real play stays well under it (about 5 a second even for fast
 * tapping); it only stops scripts and auto-clickers from flooding a room, since every message
 * counts against the free tier (D33).
 */
export const MOVE_LIMIT = { perSecond: 10, burst: 10 } as const;

/**
 * Live moves (D55) wait in the room's memory for the next ordinary save; after this long without
 * one, the room saves anyway. Until then a timer keeps the room awake, so sleeping can't lose them.
 */
export const LIVE_MAX_UNSAVED_MS = 60_000;

/** The 3-2-1 every screen shows between Start and play. */
export const START_COUNTDOWN_MS = 3_000;

/** The countdown, or the `START_COUNTDOWN_MS` env override (0 in tests, so they needn't wait). */
export function startCountdownMs(override: string | undefined): number {
  const ms = Number(override);
  return override !== undefined && Number.isInteger(ms) && ms >= 0 ? ms : START_COUNTDOWN_MS;
}

/** How long a declined person waits before they can ask again. 5 s while testing; raise before launch (e.g. 1 hour). */
export const ASK_AGAIN_AFTER_MS = 5_000;
/** Random codes tried before giving up when creating a room. */
export const ROOM_CODE_ATTEMPTS = 5;

/** The RealtimeKit preset everyone joins voice with: audio-only, no host controls (D70). */
export const VOICE_PRESET_NAME = "player";
/**
 * A connection asking to join voice again sooner than this is ignored: each join is a call to
 * RealtimeKit, and a real join (tap, connect) never repeats faster.
 */
export const VOICE_JOIN_GAP_MS = 2_000;
