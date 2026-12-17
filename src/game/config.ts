// Every game number lives here and nowhere else (game-rules.md § XP and levels).
// The XP sizes and the level curve are placeholders until Rob decides them (B-146).

/** Rob's time zone. A check-in's day and "today" are local dates here. */
export const TIME_ZONE = "America/Detroit";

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

/** The days in a Sunday review's week: the local days ending today, today included. */
export const REVIEW_WEEK_DAYS = 7;

/** An active level is stalled after this many active days with no progress (game-rules.md § Sunday review). */
export const STALL_DAYS = 14;
