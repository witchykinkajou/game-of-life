import { REVIEW_WEEK_DAYS, STALL_DAYS } from "../game/config";
import { daysBetween } from "../game/dates";
import type { QuietLevel } from "../game/review";
import type { TargetProgress } from "../game/targets";

// A node's progress in plain words, the same in every area (ui.md principle 3):
// counts, never XP, percentages or bars.

function days(n: number): string {
  return n === 1 ? "1 day" : `${String(n)} days`;
}

/** "2 of the last 7 days", or "4 of 6". A total past its count reads as met: "6 of 6". */
export function progressWords(progress: TargetProgress): string {
  if (progress.kind === "rolling") return `${String(progress.done)} of the last ${days(progress.windowDays)}`;
  return `${String(Math.min(progress.done, progress.needed))} of ${String(progress.needed)}`;
}

/** "Started today", "Started yesterday", "Started 12 days ago". */
export function startedWords(firstDay: string, today: string): string {
  const n = daysBetween(firstDay, today);
  if (n <= 0) return "Started today";
  if (n === 1) return "Started yesterday";
  return `Started ${String(n)} days ago`;
}

/** A count of days as a reader says it: "2 weeks" for 14, "10 days" for 10. */
export function spanWords(n: number): string {
  if (n % 7 !== 0) return days(n);
  return n === 7 ? "1 week" : `${String(n / 7)} weeks`;
}

/** A tracker's week in the Sunday review: "Walked 20 minutes: 4 of the last 7 days". */
export function weekWords(label: string, n: number): string {
  return `${label}: ${String(n)} of the last ${days(REVIEW_WEEK_DAYS)}`;
}

/**
 * Why a level is listed as quiet. Only a full-game level is called stalled: an
 * effort or undecided one says what happened, in plain words (ui.md, invariant 1).
 */
export function quietWords(level: Pick<QuietLevel, "scored" | "reason">): string {
  const span = spanWords(STALL_DAYS);
  if (level.scored) {
    return level.reason === "no-progress" ? `Stalled: no progress on its target for ${span}.` : `Stalled: active ${span} with no target.`;
  }
  return level.reason === "no-progress" ? `No check-ins on this one for ${span}.` : `Active ${span}, with nothing to count.`;
}
