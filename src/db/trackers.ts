export type Tracker = {
  id: number;
  slug: string;
  label: string;
};

/** The tracker's key: lowercase letters and digits joined by hyphens. Empty if there are none. */
export function trackerSlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function toTracker(row: Record<string, unknown>): Tracker {
  const { id, slug, label } = row;
  if (typeof id !== "number" || typeof slug !== "string" || typeof label !== "string") {
    throw new TypeError("trackers: unexpected row shape");
  }
  return { id, slug, label };
}

export async function listTrackers(db: D1Database): Promise<Tracker[]> {
  const { results } = await db.prepare("SELECT id, slug, label FROM trackers ORDER BY label COLLATE NOCASE").all();
  return results.map(toTracker);
}

/** The tracker a check-in names by its slug, or null if there is none. Never creates one. */
export async function getTrackerBySlug(db: D1Database, slug: string): Promise<Tracker | null> {
  const row = await db.prepare("SELECT id, slug, label FROM trackers WHERE slug = ?").bind(slug).first();
  return row === null ? null : toTracker(row);
}

export async function getTracker(db: D1Database, id: number): Promise<Tracker | null> {
  const row = await db.prepare("SELECT id, slug, label FROM trackers WHERE id = ?").bind(id).first();
  return row === null ? null : toTracker(row);
}

/** True if an active node's target counts this tracker. */
export async function countedByActiveNode(db: D1Database, trackerId: number): Promise<boolean> {
  const row = await db.prepare("SELECT 1 AS yes FROM nodes WHERE state = 'active' AND target_tracker_id = ? LIMIT 1").bind(trackerId).first();
  return row !== null;
}
