import { z } from "zod";
import type { ActionKind, BustOrBankConfig, ModifierKind } from "./types";

/** Every tunable number for Flip 7 (spec section 15). */

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 18;

/** Host settings: target 100–500 in 50s (default 200), turn 10–120 s in 5s (default 30). */
export const TARGET_SCORE_MIN = 100;
export const TARGET_SCORE_MAX = 500;
export const TARGET_SCORE_STEP = 50;
export const TURN_SECONDS_MIN = 10;
export const TURN_SECONDS_MAX = 120;
export const TURN_SECONDS_STEP = 5;

export const DEFAULT_CONFIG: BustOrBankConfig = {
  targetScore: 200,
  turnSeconds: 30,
};

export const configSchema = z.strictObject({
  targetScore: z
    .number()
    .int()
    .min(TARGET_SCORE_MIN)
    .max(TARGET_SCORE_MAX)
    .multipleOf(TARGET_SCORE_STEP),
  turnSeconds: z
    .number()
    .int()
    .min(TURN_SECONDS_MIN)
    .max(TURN_SECONDS_MAX)
    .multipleOf(TURN_SECONDS_STEP),
});

/** The deck: one 0 and n copies of each number n up to 12, one of each modifier, 3 of each action. */
export const MAX_NUMBER = 12;
export const MODIFIERS: readonly ModifierKind[] = ["+2", "+4", "+6", "+8", "+10", "x2"];
export const ACTIONS: readonly ActionKind[] = ["freeze", "flipThree", "secondChance"];
export const COPIES_PER_ACTION = 3;
export const DECK_SIZE = 94;

export const FLIP_7_COUNT = 7;
export const FLIP_7_BONUS = 15;
export const FLIP_THREE_CARDS = 3;

/** An away player's choice waits this long before the host is asked (F12). */
export const AWAY_WAIT_SECONDS = 60;
/** After tapping Continue, a player may start the next round this long later (F13). */
export const FORCE_NEXT_SECONDS = 10;
/**
 * A card drawn on a turn is shown face up, large, in the middle of the table, then flies to
 * where it goes (F17). The next decision, and its timer, start once it has (section 13).
 */
export const REVEAL_MS = 2400;
/** Each of a Flip Three's three cards gets a shorter reveal. */
export const FLIP_THREE_REVEAL_MS = 1600;
/** The deal is quicker: one small card to every seat, no reveal. */
export const DEAL_REVEAL_MS = 300;
/**
 * The round that decides the game is shown before the results (F18): its last card is revealed,
 * then its summary, with the winner, stays this long.
 */
export const FINAL_SUMMARY_SECONDS = 6;
/** How many recent happenings the view carries for the screens to animate. */
export const LOG_SIZE = 40;
