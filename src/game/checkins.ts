import { addDays, requireLocalDate } from "./dates";

// Check-ins, from game-rules.md invariant 6: one per tracker per day, and a
// check-in can be removed the same day, never after. The UNIQUE (tracker_id,
// day) index keeps a second one the same day out, so adding needs no decision
// here; undoing does.

export interface UndoRefusal {
  ok: false;
  reason: "nothing-today";
  message: string;
}

/** Undo today's check-in. `days` are the days the tracker is in; anything older stays. */
export function undoCheckIn(days: readonly string[], today: string): { ok: true; day: string } | UndoRefusal {
  requireLocalDate(today);
  if (days.includes(today)) return { ok: true, day: today };
  return { ok: false, reason: "nothing-today", message: "Nothing to undo today." };
}

/** The days a Shortcut may check in: a morning Health run sends yesterday's steps and sleep. */
export type ShortcutDay = "today" | "yesterday";

/** The local date a Shortcut's check-in lands on. Nothing older than yesterday can be checked in. */
export function checkinDay(when: ShortcutDay, today: string): string {
  requireLocalDate(today);
  return when === "yesterday" ? addDays(today, -1) : today;
}
