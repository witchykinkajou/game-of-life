import { toArea, type Area } from "./areas";
import { nullableString, toLevel, type Branch } from "./branches";

// Read-only queries for the tree view (B-152): every area at a glance, and one
// area's branches with their levels.

export type AreaSummary = {
  area: Area;
  branchCount: number;
  /** Titles of the area's active nodes, by branch (oldest first) then position. */
  active: string[];
};

export type AreaBranch = Omit<Branch, "area">;

function toRecord(row: unknown, table: string): Record<string, unknown> {
  if (typeof row !== "object" || row === null) throw new TypeError(`${table}: unexpected row`);
  return { ...row };
}

/** All twelve areas in order, each with its branch count and the titles of its active nodes. */
export async function listAreaSummaries(db: D1Database): Promise<AreaSummary[]> {
  const [areaRows, activeRows] = await db.batch([
    db.prepare(
      `SELECT a.id, a.slug, a.name, a.mode, a.sort, (SELECT count(*) FROM branches b WHERE b.area_id = a.id) AS branch_count
       FROM areas a ORDER BY a.sort`,
    ),
    db.prepare(
      `SELECT b.area_id, n.title FROM nodes n JOIN branches b ON b.id = n.branch_id
       WHERE n.state = 'active' ORDER BY b.id, n.position`,
    ),
  ]);
  if (areaRows === undefined || activeRows === undefined) throw new TypeError("tree: missing results");

  const active = new Map<number, string[]>();
  for (const row of activeRows.results) {
    const { area_id, title } = toRecord(row, "nodes");
    if (typeof area_id !== "number" || typeof title !== "string") throw new TypeError("nodes: unexpected row shape");
    const titles = active.get(area_id) ?? [];
    titles.push(title);
    active.set(area_id, titles);
  }

  return areaRows.results.map((row) => {
    const record = toRecord(row, "areas");
    const { branch_count } = record;
    if (typeof branch_count !== "number") throw new TypeError("areas: unexpected branch count");
    const area = toArea(record);
    return { area, branchCount: branch_count, active: active.get(area.id) ?? [] };
  });
}

/** An area's branches, oldest first, each with its levels in order. */
export async function listBranchesInArea(db: D1Database, areaId: number): Promise<AreaBranch[]> {
  const [branchRows, levelRows] = await db.batch([
    db.prepare("SELECT id, name, goal, reward, deadline FROM branches WHERE area_id = ? ORDER BY id").bind(areaId),
    db
      .prepare(
        `SELECT n.branch_id, n.id, n.position, n.title, n.finish_line, n.target_kind, n.target_count, n.target_window_days, n.xp, n.reward, n.state,
                t.id AS tracker_id, t.slug AS tracker_slug, t.label AS tracker_label
         FROM nodes n JOIN branches b ON b.id = n.branch_id LEFT JOIN trackers t ON t.id = n.target_tracker_id
         WHERE b.area_id = ? ORDER BY n.branch_id, n.position`,
      )
      .bind(areaId),
  ]);
  if (branchRows === undefined || levelRows === undefined) throw new TypeError("tree: missing results");

  const levels = new Map<number, AreaBranch["levels"]>();
  for (const row of levelRows.results) {
    const record = toRecord(row, "nodes");
    const { branch_id } = record;
    if (typeof branch_id !== "number") throw new TypeError("nodes: unexpected branch id");
    const list = levels.get(branch_id) ?? [];
    list.push(toLevel(record));
    levels.set(branch_id, list);
  }

  return branchRows.results.map((row) => {
    const record = toRecord(row, "branches");
    const { id, name } = record;
    if (typeof id !== "number" || typeof name !== "string") throw new TypeError("branches: unexpected row shape");
    return {
      id,
      name,
      goal: nullableString(record["goal"], "goal"),
      reward: nullableString(record["reward"], "reward"),
      deadline: nullableString(record["deadline"], "deadline"),
      levels: levels.get(id) ?? [],
    };
  });
}
