import { MAX_WINDOW_DAYS } from "./config";
import { addDays, requireLocalDate } from "./dates";

/**
 * What a node counts. `rolling`: at least `count` check-ins in the last
 * `windowDays` days, today included. `total`: at least `count` check-ins
 * while the node has been active.
 */
export type Target =
  | { readonly kind: "rolling"; readonly count: number; readonly windowDays: number }
  | { readonly kind: "total"; readonly count: number };

/** Days a node was active, both ends included. `to` is null while it still is. */
export interface ActiveSpan {
  readonly from: string;
  readonly to: string | null;
}

export type TargetProgress =
  | { kind: "rolling"; done: number; needed: number; windowDays: number; met: boolean }
  | { kind: "total"; done: number; needed: number; met: boolean };

export type TargetCheck =
  | { ok: true }
  | { ok: false; reason: "bad-count" | "bad-window" | "count-over-window"; message: string };

/** Whether a target can be counted and met. */
export function checkTarget(target: Target): TargetCheck {
  if (!Number.isInteger(target.count) || target.count < 1) {
    return { ok: false, reason: "bad-count", message: "A target needs a whole number of days, 1 or more." };
  }
  if (target.kind === "rolling") {
    const { windowDays } = target;
    if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > MAX_WINDOW_DAYS) {
      return { ok: false, reason: "bad-window", message: `A window is 1 to ${String(MAX_WINDOW_DAYS)} days.` };
    }
    if (target.count > windowDays) {
      return { ok: false, reason: "count-over-window", message: "A target can't ask for more days than its window has." };
    }
  }
  return { ok: true };
}

/**
 * How far a node's target has come by `today`. Only check-ins on days the node
 * was active count (SPEC rule 5: data only moves active nodes). Each day counts
 * once. A gap never resets anything: a day only stops counting when it leaves a
 * rolling window. This returns counts only: finishing a node is the player's tap.
 */
export function targetProgress(input: {
  target: Target;
  checkinDays: readonly string[];
  today: string;
  activeSpans: readonly ActiveSpan[];
}): TargetProgress {
  const { target, activeSpans } = input;
  const check = checkTarget(target);
  if (!check.ok) throw new RangeError(check.message);
  const today = requireLocalDate(input.today);
  const spans = activeSpans.map((span) => ({
    from: requireLocalDate(span.from),
    to: span.to === null ? today : requireLocalDate(span.to),
  }));
  // YYYY-MM-DD strings sort the same way as the dates they name.
  const earliest = target.kind === "rolling" ? addDays(today, 1 - target.windowDays) : null;
  const counted = new Set<string>();
  for (const day of input.checkinDays) {
    requireLocalDate(day);
    if (day > today) continue;
    if (earliest !== null && day < earliest) continue;
    if (spans.some((span) => span.from <= day && day <= span.to)) counted.add(day);
  }
  const done = counted.size;
  if (target.kind === "rolling") {
    return { kind: "rolling", done, needed: target.count, windowDays: target.windowDays, met: done >= target.count };
  }
  return { kind: "total", done, needed: target.count, met: done >= target.count };
}
