import { isStarted } from "../game/branches";
import { isNodeState, type NodeState } from "../game/nodes";
import type { Target } from "../game/targets";
import { toArea, type Area } from "./areas";
import { trackerSlug, type Tracker } from "./trackers";

export type NewLevel = {
  title: string;
  finishLine: string;
  /** The tracker is found by its slug, or made from this label if it's new. */
  target: (Target & { trackerLabel: string }) | null;
  xp: number | null;
  reward: string | null;
  state: NodeState;
};

export type NewBranch = {
  areaId: number;
  name: string;
  goal: string | null;
  reward: string | null;
  deadline: string | null;
  levels: NewLevel[];
};

export type Level = {
  id: number;
  position: number;
  title: string;
  finishLine: string;
  target: (Target & { tracker: Tracker }) | null;
  xp: number | null;
  reward: string | null;
  state: NodeState;
};

export type Branch = {
  id: number;
  name: string;
  goal: string | null;
  reward: string | null;
  deadline: string | null;
  area: Area;
  levels: Level[];
};

/** A level as an edit leaves it. A started level changes only its words and its place. */
export type EditedLevel =
  | { started: true; id: number; title: string; finishLine: string; reward: string | null }
  | ({ started: false; id: number | null } & NewLevel);

export type BranchEdit = {
  id: number;
  name: string;
  goal: string | null;
  reward: string | null;
  deadline: string | null;
  /** The started levels the edit was decided on, as `startedKey` writes them. */
  startedKey: string;
  /** Levels nobody had started, taken out of the branch. */
  removed: number[];
  /** Every level the branch keeps, in their new order. */
  levels: EditedLevel[];
};

/**
 * The branch's started levels and their states, "12:done,13:active", by id.
 * The SQL in saveBranchEdit builds the same text, so an edit saves only if no
 * level was started, shelved or finished since the form was read.
 */
export function startedKey(levels: readonly { id: number; state: NodeState }[]): string {
  return levels
    .filter((level) => isStarted(level.state))
    .sort((a, b) => a.id - b.id)
    .map((level) => `${String(level.id)}:${level.state}`)
    .join(",");
}

const STARTED_KEY = `coalesce((SELECT group_concat(id || ':' || state, ',' ORDER BY id) FROM nodes
  WHERE branch_id = ? AND state IN ('active', 'shelved', 'done')), '') = ?`;

/**
 * Saves an edit decided by validateEdit in one batch. Every statement repeats
 * the started levels it was decided on (architecture.md § Rules, guarded
 * writes), and the branch row changes last: `saved` is false when a level was
 * started, shelved or finished in the meantime, and then nothing changed.
 */
export async function saveBranchEdit(db: D1Database, edit: BranchEdit, now: Date): Promise<{ saved: boolean }> {
  const guard = [edit.id, edit.startedKey] as const;
  const statements: D1PreparedStatement[] = [];

  for (const level of edit.levels) {
    if (level.started || level.target === null) continue;
    statements.push(
      db
        .prepare(`INSERT INTO trackers (slug, label, created_at) SELECT ?, ?, ? WHERE ${STARTED_KEY} ON CONFLICT (slug) DO NOTHING`)
        .bind(trackerSlug(level.target.trackerLabel), level.target.trackerLabel, now.toISOString(), ...guard),
    );
  }
  if (edit.removed.length > 0) {
    statements.push(
      db
        .prepare(
          `DELETE FROM nodes WHERE branch_id = ? AND id IN (${edit.removed.map(() => "?").join(", ")})
           AND state IN ('locked', 'available') AND ${STARTED_KEY}`,
        )
        .bind(edit.id, ...edit.removed, ...guard),
    );
  }
  // Positions are unique per branch: move every level out of the way first.
  statements.push(db.prepare(`UPDATE nodes SET position = position + 1000 WHERE branch_id = ? AND ${STARTED_KEY}`).bind(edit.id, ...guard));

  edit.levels.forEach((level, index) => {
    const position = index + 1;
    if (level.started) {
      statements.push(
        db
          .prepare(`UPDATE nodes SET position = ?, title = ?, finish_line = ?, reward = ? WHERE id = ? AND branch_id = ? AND ${STARTED_KEY}`)
          .bind(position, level.title, level.finishLine, level.reward, level.id, edit.id, ...guard),
      );
      return;
    }
    const { target } = level;
    const fields = [
      position,
      level.title,
      level.finishLine,
      target?.kind ?? null,
      target === null ? null : trackerSlug(target.trackerLabel),
      target?.count ?? null,
      target?.kind === "rolling" ? target.windowDays : null,
      level.xp,
      level.reward,
      level.state,
    ];
    if (level.id === null) {
      statements.push(
        db
          .prepare(
            `INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state)
             SELECT ?, ?, ?, ?, ?, (SELECT id FROM trackers WHERE slug = ?), ?, ?, ?, ?, ? WHERE ${STARTED_KEY}`,
          )
          .bind(edit.id, ...fields, ...guard),
      );
      return;
    }
    statements.push(
      db
        .prepare(
          `UPDATE nodes SET position = ?, title = ?, finish_line = ?, target_kind = ?, target_tracker_id = (SELECT id FROM trackers WHERE slug = ?),
             target_count = ?, target_window_days = ?, xp = ?, reward = ?, state = ?
           WHERE id = ? AND branch_id = ? AND state IN ('locked', 'available') AND ${STARTED_KEY}`,
        )
        .bind(...fields, level.id, edit.id, ...guard),
    );
  });

  statements.push(
    db
      .prepare(`UPDATE branches SET name = ?, goal = ?, reward = ?, deadline = ? WHERE id = ? AND ${STARTED_KEY}`)
      .bind(edit.name, edit.goal, edit.reward, edit.deadline, edit.id, ...guard),
  );
  const results = await db.batch(statements);
  const last = results[results.length - 1];
  if (last === undefined) throw new TypeError("branches: no result for the edit");
  return { saved: last.meta.changes === 1 };
}

/**
 * Deletes a branch with no done level: its levels, the days they were active,
 * then the branch, in one batch. Each statement checks again that no level is
 * done (game/branches.ts deleteBranch), so `saved` is false and nothing goes
 * if one was finished in the meantime.
 */
export async function removeBranch(db: D1Database, id: number): Promise<{ saved: boolean }> {
  const guard = "NOT EXISTS (SELECT 1 FROM nodes WHERE branch_id = ? AND state = 'done')";
  const results = await db.batch([
    db.prepare(`DELETE FROM active_spans WHERE node_id IN (SELECT id FROM nodes WHERE branch_id = ?) AND ${guard}`).bind(id, id),
    db.prepare(`DELETE FROM nodes WHERE branch_id = ? AND ${guard}`).bind(id, id),
    db.prepare(`DELETE FROM branches WHERE id = ? AND ${guard}`).bind(id, id),
  ]);
  const last = results[2];
  if (last === undefined) throw new TypeError("branches: no result for the delete");
  return { saved: last.meta.changes === 1 };
}

/** Every branch's id, name and area, oldest first: the links on All areas. */
export async function listBranchNames(db: D1Database): Promise<{ id: number; name: string; areaId: number }[]> {
  const { results } = await db.prepare("SELECT id, name, area_id FROM branches ORDER BY id").all();
  return results.map((row) => {
    const { id, name, area_id } = row;
    if (typeof id !== "number" || typeof name !== "string" || typeof area_id !== "number") {
      throw new TypeError("branches: unexpected row shape");
    }
    return { id, name, areaId: area_id };
  });
}

/**
 * Saves a branch, its levels and any new trackers in one batch: D1 runs a batch
 * as one transaction, so a failed row saves nothing. Returns the branch id.
 */
export async function createBranch(db: D1Database, branch: NewBranch, now: Date): Promise<number> {
  const createdAt = now.toISOString();
  const statements: D1PreparedStatement[] = [];

  for (const level of branch.levels) {
    if (level.target === null) continue;
    statements.push(
      db
        .prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?) ON CONFLICT (slug) DO NOTHING")
        .bind(trackerSlug(level.target.trackerLabel), level.target.trackerLabel, createdAt),
    );
  }

  const insertBranch = db
    .prepare("INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
    .bind(branch.areaId, branch.name, branch.goal, branch.reward, branch.deadline, createdAt);
  const branchIndex = statements.push(insertBranch) - 1;

  // ids are INTEGER PRIMARY KEY and D1 writes one at a time, so max(id) is the
  // branch just inserted. Never last_insert_rowid(): after the first node it's
  // that node's id.
  branch.levels.forEach((level, index) => {
    const { target } = level;
    statements.push(
      db
        .prepare(
          `INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state)
           VALUES ((SELECT max(id) FROM branches), ?, ?, ?, ?, (SELECT id FROM trackers WHERE slug = ?), ?, ?, ?, ?, ?)`,
        )
        .bind(
          index + 1,
          level.title,
          level.finishLine,
          target?.kind ?? null,
          target === null ? null : trackerSlug(target.trackerLabel),
          target?.count ?? null,
          target?.kind === "rolling" ? target.windowDays : null,
          level.xp,
          level.reward,
          level.state,
        ),
    );
  });

  const results = await db.batch(statements);
  const id = results[branchIndex]?.results[0];
  if (typeof id !== "object" || id === null || !("id" in id) || typeof id.id !== "number") {
    throw new TypeError("branches: no id returned");
  }
  return id.id;
}

function nullableString(value: unknown, column: string): string | null {
  if (value === null || typeof value === "string") return value;
  throw new TypeError(`branches: unexpected ${column}`);
}

function nullableNumber(value: unknown, column: string): number | null {
  if (value === null || typeof value === "number") return value;
  throw new TypeError(`nodes: unexpected ${column}`);
}

/** A level's target from a row with the target columns and its tracker as tracker_id, tracker_slug, tracker_label. */
export function toTarget(row: Record<string, unknown>): Level["target"] {
  const { target_kind, target_count, target_window_days, tracker_id, tracker_slug, tracker_label } = row;
  if (target_kind === null) return null;
  if (
    typeof target_count !== "number" ||
    typeof tracker_id !== "number" ||
    typeof tracker_slug !== "string" ||
    typeof tracker_label !== "string"
  ) {
    throw new TypeError("nodes: unexpected target shape");
  }
  const tracker = { id: tracker_id, slug: tracker_slug, label: tracker_label };
  if (target_kind === "total") return { kind: "total", count: target_count, tracker };
  if (target_kind === "rolling" && typeof target_window_days === "number") {
    return { kind: "rolling", count: target_count, windowDays: target_window_days, tracker };
  }
  throw new TypeError("nodes: unexpected target kind");
}

function toLevel(row: Record<string, unknown>): Level {
  const { id, position, title, finish_line, state } = row;
  if (
    typeof id !== "number" ||
    typeof position !== "number" ||
    typeof title !== "string" ||
    typeof finish_line !== "string" ||
    !isNodeState(state)
  ) {
    throw new TypeError("nodes: unexpected row shape");
  }
  return {
    id,
    position,
    title,
    finishLine: finish_line,
    target: toTarget(row),
    xp: nullableNumber(row["xp"], "xp"),
    reward: nullableString(row["reward"], "reward"),
    state,
  };
}

/** A branch with its area and its levels in order, or null if there's no such branch. */
export async function getBranch(db: D1Database, id: number): Promise<Branch | null> {
  const [branchRows, levelRows] = await db.batch([
    db
      .prepare(
        `SELECT b.id, b.name, b.goal, b.reward, b.deadline, a.id AS area_id, a.slug, a.name AS area_name, a.mode, a.sort
         FROM branches b JOIN areas a ON a.id = b.area_id WHERE b.id = ?`,
      )
      .bind(id),
    db
      .prepare(
        `SELECT n.id, n.position, n.title, n.finish_line, n.target_kind, n.target_count, n.target_window_days, n.xp, n.reward, n.state,
                t.id AS tracker_id, t.slug AS tracker_slug, t.label AS tracker_label
         FROM nodes n LEFT JOIN trackers t ON t.id = n.target_tracker_id
         WHERE n.branch_id = ? ORDER BY n.position`,
      )
      .bind(id),
  ]);
  const row = branchRows?.results[0];
  if (row === undefined || levelRows === undefined) return null;
  if (typeof row !== "object" || row === null) throw new TypeError("branches: unexpected row");
  const record: Record<string, unknown> = { ...row };
  const { name } = record;
  if (typeof record["id"] !== "number" || typeof name !== "string") throw new TypeError("branches: unexpected row shape");
  return {
    id: record["id"],
    name,
    goal: nullableString(record["goal"], "goal"),
    reward: nullableString(record["reward"], "reward"),
    deadline: nullableString(record["deadline"], "deadline"),
    area: toArea({ id: record["area_id"], slug: record["slug"], name: record["area_name"], mode: record["mode"], sort: record["sort"] }),
    levels: levelRows.results.map((level) => {
      if (typeof level !== "object" || level === null) throw new TypeError("nodes: unexpected row");
      return toLevel({ ...level });
    }),
  };
}
