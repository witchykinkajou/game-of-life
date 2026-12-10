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
