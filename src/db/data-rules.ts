import { isDataSource, type DataRule, type DataSource } from "../game/data";

// Data rules (B-164, migration 0004). A rule names a tracker that already
// exists: it never creates one.

export type SavedDataRule = DataRule & { id: number; trackerLabel: string };

function toRule(row: Record<string, unknown>): SavedDataRule {
  const { id, source, match, min_minutes, tracker_id, tracker_label } = row;
  if (
    typeof id !== "number" ||
    !isDataSource(source) ||
    typeof match !== "string" ||
    (min_minutes !== null && typeof min_minutes !== "number") ||
    typeof tracker_id !== "number" ||
    typeof tracker_label !== "string"
  ) {
    throw new TypeError("data_rules: unexpected row shape");
  }
  return { id, source, match, minMinutes: min_minutes, trackerId: tracker_id, trackerLabel: tracker_label };
}

/** Every rule, oldest first, with its tracker's label. */
export async function listDataRules(db: D1Database): Promise<SavedDataRule[]> {
  const { results } = await db
    .prepare(
      `SELECT r.id, r.source, r.match, r.min_minutes, r.tracker_id, t.label AS tracker_label
       FROM data_rules r JOIN trackers t ON t.id = r.tracker_id
       ORDER BY r.id`,
    )
    .all();
  return results.map(toRule);
}

export type NewDataRule = { source: DataSource; match: string; minMinutes: number | null; trackerId: number };

/** Saves the rule if its tracker exists. `{ saved: false }` when it doesn't. */
export async function addDataRule(db: D1Database, rule: NewDataRule, now: Date): Promise<{ saved: boolean }> {
  const { meta } = await db
    .prepare(
      `INSERT INTO data_rules (source, match, min_minutes, tracker_id, created_at)
       SELECT ?, ?, ?, id, ? FROM trackers WHERE id = ?`,
    )
    .bind(rule.source, rule.match, rule.minMinutes, now.toISOString(), rule.trackerId)
    .run();
  return { saved: meta.changes > 0 };
}

export async function deleteDataRule(db: D1Database, id: number): Promise<{ deleted: boolean }> {
  const { meta } = await db.prepare("DELETE FROM data_rules WHERE id = ?").bind(id).run();
  return { deleted: meta.changes > 0 };
}
