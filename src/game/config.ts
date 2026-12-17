// Every game number lives here and nowhere else (game-rules.md § XP and levels).
// The XP sizes and the level curve are placeholders until the maintainer decides them (B-146).

/**
 * The time zone used when `TIME_ZONE` in wrangler.jsonc is left out. Each
 * player sets their own there; a check-in's day and "today" are local dates in it.
 */
export const DEFAULT_TIME_ZONE = "America/New_York";

/** At most this many nodes are active at once (invariant 5). */
export const ACTIVE_CAP = 3;

/** The longest window a rolling target may count over, in days. */
export const MAX_WINDOW_DAYS = 28;

/** Suggested XP when a node is written. Each node carries its own number. */
export const NODE_XP_SIZES = {
  oneWeekStep: 20,
  twoWeekStep: 40,
  fourWeekStep: 80,
  goalNode: 150,
} as const;

/** Level L is reached at LEVEL_XP_STEP × L × (L − 1) total XP: 100, 300, 600, 1000. */
export const LEVEL_XP_STEP = 50;
