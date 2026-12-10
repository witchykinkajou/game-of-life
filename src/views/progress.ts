import { daysBetween } from "../game/dates";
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
