import type { AreaMode } from "./areas";
import { REVIEW_WEEK_DAYS, STALL_DAYS } from "./config";
import { addDays, requireLocalDate } from "./dates";
import type { NodeState } from "./nodes";
import type { ActiveSpan } from "./targets";
import { xpShown } from "./xp";

// The Sunday review's facts (game-rules.md § Sunday review): the week's
// check-ins, what finished, what's active, what has gone quiet, and what can be
// started. Pure: the route loads the rows, this decides what they say. It
// writes nothing and awards no XP.

export interface ReviewCheckin {
  readonly tracker: { readonly id: number; readonly label: string };
  readonly day: string;
}

export interface ReviewNode {
  readonly id: number;
  readonly title: string;
  readonly state: NodeState;
  readonly area: { readonly name: string; readonly mode: AreaMode };
  readonly branch: { readonly name: string };
  /** The tracker its target counts, or null for a level with only a finish line. */
  readonly target: { readonly tracker: { readonly id: number } } | null;
}

export interface TrackerWeek {
  label: string;
  /** Days checked in this week, 1 to 7. A tracker with none isn't listed. */
  days: number;
}

export interface FinishedLevel {
  id: number;
  title: string;
  areaName: string;
  day: string;
  /** XP its finish gave, only in a full-game area (invariant 1). */
  xp: number | null;
}

export interface ActiveLevel {
  id: number;
  title: string;
  areaName: string;
  /** The first day it was started. Shelved days stay in the count, as on the home screen. */
  firstDay: string;
}

export type QuietReason = "no-progress" | "no-target";

export interface QuietLevel {
  id: number;
  title: string;
  areaName: string;
  /** Whether its area is scored. Only a full-game level may be called stalled (ui.md, invariant 1). */
  scored: boolean;
  reason: QuietReason;
}

export interface StartableLevel {
  id: number;
  title: string;
  areaName: string;
  branchName: string;
  shelved: boolean;
}

export interface WeekReview {
  /** The first and last local days of the week, both included. */
  from: string;
  to: string;
  checkins: TrackerWeek[];
  finished: FinishedLevel[];
  active: ActiveLevel[];
  quiet: QuietLevel[];
  startable: StartableLevel[];
}

function spansThrough(spans: readonly ActiveSpan[], today: string): { from: string; to: string }[] {
  return spans.map((span) => ({ from: requireLocalDate(span.from), to: span.to === null ? today : requireLocalDate(span.to) }));
}

function isActiveOn(day: string, spans: readonly { from: string; to: string }[]): boolean {
  return spans.some((span) => span.from <= day && day <= span.to);
}

/** The first day a node was started, or null if it never was. */
function firstDay(spans: readonly { from: string }[]): string | null {
  let first: string | null = null;
  for (const span of spans) if (first === null || span.from < first) first = span.from;
  return first;
}

/** The day a done node finished: the end of its last span. Null if it has none. */
function finishDay(spans: readonly ActiveSpan[]): string | null {
  let last: string | null = null;
  for (const span of spans) if (span.to !== null && (last === null || span.to > last)) last = span.to;
  return last;
}

/**
 * Active days after `anchor`, through today: days in a span, so shelved days
 * never count. The anchor is the last check-in its target counted, or the first
 * start. Nothing here resets on a gap (invariant 3): it only measures how long
 * since the last sign of progress.
 */
function activeDaysAfter(anchor: string, spans: readonly { from: string; to: string }[], today: string): number {
  let n = 0;
  for (let day = addDays(anchor, 1); day <= today; day = addDays(day, 1)) if (isActiveOn(day, spans)) n += 1;
  return n;
}

/**
 * Whether an active level has gone quiet: `STALL_DAYS` active days with no
 * check-in its target counted, or, with no target, `STALL_DAYS` active days
 * since it was first started.
 */
function quietReason(
  node: ReviewNode,
  spans: readonly { from: string; to: string }[],
  checkinDays: ReadonlySet<string>,
  today: string,
): QuietReason | null {
  const first = firstDay(spans);
  if (first === null) return null;
  let anchor = first;
  if (node.target !== null) {
    for (const day of checkinDays) if (day > anchor && day <= today && isActiveOn(day, spans)) anchor = day;
  }
  if (activeDaysAfter(anchor, spans, today) < STALL_DAYS) return null;
  return node.target === null ? "no-target" : "no-progress";
}

/** The week at a glance, for the 7 local days ending `today`. */
export function weekReview(input: {
  today: string;
  checkins: readonly ReviewCheckin[];
  nodes: readonly ReviewNode[];
  spans: ReadonlyMap<number, readonly ActiveSpan[]>;
  xpEvents: readonly { nodeId: number; amount: number }[];
}): WeekReview {
  const today = requireLocalDate(input.today);
  const from = addDays(today, 1 - REVIEW_WEEK_DAYS);

  const weekDays = new Map<number, { label: string; days: Set<string> }>();
  const daysByTracker = new Map<number, Set<string>>();
  for (const { tracker, day } of input.checkins) {
    requireLocalDate(day);
    daysByTracker.set(tracker.id, (daysByTracker.get(tracker.id) ?? new Set<string>()).add(day));
    if (day < from || day > today) continue;
    const week = weekDays.get(tracker.id) ?? { label: tracker.label, days: new Set<string>() };
    week.days.add(day);
    weekDays.set(tracker.id, week);
  }
  const checkins = [...weekDays.values()]
    .map((week) => ({ label: week.label, days: week.days.size }))
    .sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));

  const xpByNode = new Map<number, number>();
  for (const event of input.xpEvents) xpByNode.set(event.nodeId, (xpByNode.get(event.nodeId) ?? 0) + event.amount);

  const finished: FinishedLevel[] = [];
  const active: ActiveLevel[] = [];
  const quiet: QuietLevel[] = [];
  const startable: StartableLevel[] = [];
  for (const node of input.nodes) {
    const nodeSpans = input.spans.get(node.id) ?? [];
    const base = { id: node.id, title: node.title, areaName: node.area.name };
    if (node.state === "done") {
      const day = finishDay(nodeSpans);
      if (day === null || day < from || day > today) continue;
      finished.push({ ...base, day, xp: xpShown(xpByNode.get(node.id) ?? null, node.area.mode) });
    } else if (node.state === "active") {
      const spans = spansThrough(nodeSpans, today);
      // Every active node has an open span; one made active by hand reads as started today, as on the home screen.
      active.push({ ...base, firstDay: firstDay(spans) ?? today });
      const days = node.target === null ? new Set<string>() : (daysByTracker.get(node.target.tracker.id) ?? new Set<string>());
      const reason = quietReason(node, spans, days, today);
      if (reason !== null) quiet.push({ ...base, scored: node.area.mode === "full", reason });
    } else if (node.state === "available" || node.state === "shelved") {
      startable.push({ ...base, branchName: node.branch.name, shelved: node.state === "shelved" });
    }
  }
  finished.sort((a, b) => b.day.localeCompare(a.day) || a.id - b.id);

  return { from, to: today, checkins, finished, active, quiet, startable };
}
