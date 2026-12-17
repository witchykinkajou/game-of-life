import type { DataCheckin, DataSource } from "../game/data";

// Check-ins: one tracker on one local date, unique on the pair (game-rules.md
// invariant 6). Days come from `localDate`; nothing here works one out.
// Nothing here writes XP (invariant 4): a check-in only moves a target forward.

/** Where a check-in came from: a tap, a Shortcut, or a data rule's source. */
export type CheckinSource = "app" | "shortcut" | DataSource;

/** The days each tracker was checked in, keyed by tracker id. */
export async function listCheckinDays(db: D1Database, trackerIds: readonly number[]): Promise<Map<number, string[]>> {
  const days = new Map<number, string[]>();
  if (trackerIds.length === 0) return days;
  const { results } = await db
    .prepare(`SELECT tracker_id, day FROM checkins WHERE tracker_id IN (${trackerIds.map(() => "?").join(", ")}) ORDER BY day`)
    .bind(...trackerIds)
    .all();
  for (const row of results) {
    const { tracker_id, day } = row;
    if (typeof tracker_id !== "number" || typeof day !== "string") throw new TypeError("checkins: unexpected row shape");
    days.set(tracker_id, [...(days.get(tracker_id) ?? []), day]);
  }
  return days;
}

/** The one check-in insert: a second one for that tracker that day adds nothing. */
function insertCheckin(db: D1Database, checkin: { trackerId: number; day: string; source: CheckinSource; now: Date }): D1PreparedStatement {
  return db
    .prepare("INSERT INTO checkins (tracker_id, day, source, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (tracker_id, day) DO NOTHING")
    .bind(checkin.trackerId, checkin.day, checkin.source, checkin.now.toISOString());
}

/** Adds the check-in unless that tracker is already in that day. */
export async function addCheckin(
  db: D1Database,
  checkin: { trackerId: number; day: string; source: "app" | "shortcut"; now: Date },
): Promise<{ added: boolean }> {
  const { meta } = await insertCheckin(db, checkin).run();
  return { added: meta.changes > 0 };
}

/**
 * The one writer for check-ins a data source earns (`checkinsFromEvents` in
 * src/game/data.ts), in one batch. Each uses the same insert as a tap, with the
 * event's source, so a day already in adds nothing. Returns how many were new.
 */
export async function addDataCheckins(db: D1Database, checkins: readonly DataCheckin[], now: Date): Promise<{ added: number }> {
  if (checkins.length === 0) return { added: 0 };
  const results = await db.batch(checkins.map((checkin) => insertCheckin(db, { ...checkin, now })));
  return { added: results.reduce((sum, result) => sum + result.meta.changes, 0) };
}

/** Removes that tracker's check-in on that day, and no other. */
export async function removeCheckin(db: D1Database, checkin: { trackerId: number; day: string }): Promise<{ removed: boolean }> {
  const { meta } = await db.prepare("DELETE FROM checkins WHERE tracker_id = ? AND day = ?").bind(checkin.trackerId, checkin.day).run();
  return { removed: meta.changes > 0 };
}
