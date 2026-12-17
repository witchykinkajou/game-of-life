import { requireLocalDate } from "./dates";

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
