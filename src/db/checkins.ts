// Check-ins: one tracker on one local date, unique on the pair (game-rules.md
// invariant 6). Days come from `localDate`; nothing here works one out.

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

/** Adds the check-in unless that tracker is already in that day. */
export async function addCheckin(
  db: D1Database,
  checkin: { trackerId: number; day: string; source: "app" | "shortcut"; now: Date },
): Promise<{ added: boolean }> {
  const { meta } = await db
    .prepare("INSERT INTO checkins (tracker_id, day, source, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (tracker_id, day) DO NOTHING")
    .bind(checkin.trackerId, checkin.day, checkin.source, checkin.now.toISOString())
    .run();
  return { added: meta.changes > 0 };
}

/** Removes that tracker's check-in on that day, and no other. */
export async function removeCheckin(db: D1Database, checkin: { trackerId: number; day: string }): Promise<{ removed: boolean }> {
  const { meta } = await db.prepare("DELETE FROM checkins WHERE tracker_id = ? AND day = ?").bind(checkin.trackerId, checkin.day).run();
  return { removed: meta.changes > 0 };
}

/**
 * Check-ins with their tracker, for the Sunday review: every one on or after
 * `since`, and every one ever for `trackerIds` (the trackers active levels count).
 */
export async function listReviewCheckins(
  db: D1Database,
  input: { since: string; trackerIds: readonly number[] },
): Promise<{ tracker: { id: number; label: string }; day: string }[]> {
  const { since, trackerIds } = input;
  const orTracker = trackerIds.length === 0 ? "" : ` OR c.tracker_id IN (${trackerIds.map(() => "?").join(", ")})`;
  const { results } = await db
    .prepare(`SELECT t.id, t.label, c.day FROM checkins c JOIN trackers t ON t.id = c.tracker_id WHERE c.day >= ?${orTracker} ORDER BY c.day, t.id`)
    .bind(since, ...trackerIds)
    .all();
  return results.map((row) => {
    const { id, label, day } = row;
    if (typeof id !== "number" || typeof label !== "string" || typeof day !== "string") throw new TypeError("checkins: unexpected row shape");
    return { tracker: { id, label }, day };
  });
}
