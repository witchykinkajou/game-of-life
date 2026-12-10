// Check-ins: one tracker on one local date. B-150 reads them; B-151 writes them.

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
