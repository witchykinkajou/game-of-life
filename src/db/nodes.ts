import { isNodeState, type BranchLevel, type NodeState } from "../game/nodes";
import type { ActiveSpan } from "../game/targets";
import type { XpAward } from "../game/xp";
import { toArea, type Area } from "./areas";
import { toTarget, type Level } from "./branches";

// Nodes in play: what the home screen shows, and the start, shelve and finish
// writes. Each write is decided in src/game/ first; the SQL only checks that
// nothing changed since (architecture.md § Rules, guarded writes).

/** A node with the branch and area it sits in. */
export type PlayNode = {
  id: number;
  position: number;
  title: string;
  finishLine: string;
  target: Level["target"];
  xp: number | null;
  state: NodeState;
  branch: { id: number; name: string };
  area: Area;
};

const COLUMNS = `n.id, n.position, n.title, n.finish_line, n.target_kind, n.target_count, n.target_window_days, n.xp, n.state,
  t.id AS tracker_id, t.slug AS tracker_slug, t.label AS tracker_label,
  b.id AS branch_id, b.name AS branch_name,
  a.id AS area_id, a.slug AS area_slug, a.name AS area_name, a.mode AS area_mode, a.sort AS area_sort`;

const FROM = `FROM nodes n
  JOIN branches b ON b.id = n.branch_id
  JOIN areas a ON a.id = b.area_id
  LEFT JOIN trackers t ON t.id = n.target_tracker_id`;

const PLAY_NODE = `SELECT ${COLUMNS} ${FROM}`;

function record(row: unknown, table: string): Record<string, unknown> {
  if (typeof row !== "object" || row === null) throw new TypeError(`${table}: unexpected row`);
  return { ...row };
}

function toPlayNode(row: Record<string, unknown>): PlayNode {
  const { id, position, title, finish_line, xp, state, branch_id, branch_name } = row;
  if (
    typeof id !== "number" ||
    typeof position !== "number" ||
    typeof title !== "string" ||
    typeof finish_line !== "string" ||
    !(xp === null || typeof xp === "number") ||
    !isNodeState(state) ||
    typeof branch_id !== "number" ||
    typeof branch_name !== "string"
  ) {
    throw new TypeError("nodes: unexpected row shape");
  }
  return {
    id,
    position,
    title,
    finishLine: finish_line,
    target: toTarget(row),
    xp,
    state,
    branch: { id: branch_id, name: branch_name },
    area: toArea({ id: row["area_id"], slug: row["area_slug"], name: row["area_name"], mode: row["area_mode"], sort: row["area_sort"] }),
  };
}

function toCount(row: unknown): number {
  const n = record(row, "nodes")["n"];
  if (typeof n !== "number") throw new TypeError("nodes: unexpected count");
  return n;
}

/** Active, available and shelved nodes, by area order, then branch, then level. */
export async function listPlayNodes(db: D1Database): Promise<PlayNode[]> {
  const { results } = await db
    .prepare(`${PLAY_NODE} WHERE n.state IN ('active', 'available', 'shelved') ORDER BY a.sort, b.id, n.position`)
    .all();
  return results.map((row) => toPlayNode(record(row, "nodes")));
}

/** Done nodes with a span that ended on or after `since`: the ones that may have finished this week. */
export async function listDoneSince(db: D1Database, since: string): Promise<PlayNode[]> {
  const { results } = await db
    .prepare(
      `${PLAY_NODE} WHERE n.state = 'done' AND EXISTS (SELECT 1 FROM active_spans s WHERE s.node_id = n.id AND s.to_day >= ?)
       ORDER BY a.sort, b.id, n.position`,
    )
    .bind(since)
    .all();
  return results.map((row) => toPlayNode(record(row, "nodes")));
}

/** The levels of the branch a node is in, by position. */
function branchLevelsOf(db: D1Database, nodeId: number): D1PreparedStatement {
  return db
    .prepare("SELECT id, position, state FROM nodes WHERE branch_id = (SELECT branch_id FROM nodes WHERE id = ?) ORDER BY position")
    .bind(nodeId);
}

function toBranchLevels(rows: readonly unknown[]): BranchLevel[] {
  return rows.map((level): BranchLevel => {
    const { id, position, state } = record(level, "nodes");
    if (typeof id !== "number" || typeof position !== "number" || !isNodeState(state)) {
      throw new TypeError("nodes: unexpected level row");
    }
    return { id, position, state };
  });
}

/** One node, the levels of its branch, and how many nodes are active: what a move needs. */
export async function getPlayNode(
  db: D1Database,
  id: number,
): Promise<{ node: PlayNode; levels: BranchLevel[]; activeCount: number } | null> {
  const [nodeRows, levelRows, countRows] = await db.batch([
    db.prepare(`${PLAY_NODE} WHERE n.id = ?`).bind(id),
    branchLevelsOf(db, id),
    db.prepare("SELECT count(*) AS n FROM nodes WHERE state = 'active'"),
  ]);
  const row = nodeRows?.results[0];
  if (row === undefined || levelRows === undefined || countRows === undefined) return null;
  return { node: toPlayNode(record(row, "nodes")), levels: toBranchLevels(levelRows.results), activeCount: toCount(countRows.results[0]) };
}

export async function hasBranches(db: D1Database): Promise<boolean> {
  const row = await db.prepare("SELECT EXISTS (SELECT 1 FROM branches) AS n").first();
  return toCount(row) === 1;
}

/** The days each node was active, oldest first, keyed by node id. */
export async function listActiveSpans(db: D1Database, nodeIds: readonly number[]): Promise<Map<number, ActiveSpan[]>> {
  const spans = new Map<number, ActiveSpan[]>();
  if (nodeIds.length === 0) return spans;
  const { results } = await db
    .prepare(`SELECT node_id, from_day, to_day FROM active_spans WHERE node_id IN (${nodeIds.map(() => "?").join(", ")}) ORDER BY from_day, id`)
    .bind(...nodeIds)
    .all();
  for (const row of results) {
    const { node_id, from_day, to_day } = record(row, "active_spans");
    if (typeof node_id !== "number" || typeof from_day !== "string" || !(to_day === null || typeof to_day === "string")) {
      throw new TypeError("active_spans: unexpected row shape");
    }
    spans.set(node_id, [...(spans.get(node_id) ?? []), { from: from_day, to: to_day }]);
  }
  return spans;
}

/** A done node, the XP its finish gave and its branch's levels, for the "Finished" line. Null if it isn't done. */
export async function getFinishedNode(
  db: D1Database,
  id: number,
): Promise<{ node: PlayNode; earned: number | null; levels: BranchLevel[] } | null> {
  const [nodeRows, levelRows] = await db.batch([
    db
      .prepare(
        `SELECT ${COLUMNS}, (SELECT amount FROM xp_events WHERE node_id = n.id AND reason = 'node-finished') AS earned
         ${FROM} WHERE n.id = ? AND n.state = 'done'`,
      )
      .bind(id),
    branchLevelsOf(db, id),
  ]);
  const row = nodeRows?.results[0];
  if (row === undefined || levelRows === undefined) return null;
  const finished = record(row, "nodes");
  const { earned } = finished;
  if (!(earned === null || typeof earned === "number")) throw new TypeError("xp_events: unexpected amount");
  return { node: toPlayNode(finished), earned, levels: toBranchLevels(levelRows.results) };
}

function saved(result: D1Result | undefined): { saved: boolean } {
  if (result === undefined) throw new TypeError("nodes: no result for the state change");
  return { saved: result.meta.changes === 1 };
}

/**
 * Starts a node that src/game/ allowed from state `from` with `activeCount`
 * active. Saves nothing if either has changed since (a double tap, another tab).
 */
export async function saveStart(
  db: D1Database,
  input: { nodeId: number; from: NodeState; activeCount: number; today: string },
): Promise<{ saved: boolean }> {
  const { nodeId, from, activeCount, today } = input;
  const guard = "(SELECT state FROM nodes WHERE id = ?) = ? AND (SELECT count(*) FROM nodes WHERE state = 'active') = ?";
  const results = await db.batch([
    db.prepare(`INSERT INTO active_spans (node_id, from_day) SELECT ?, ? WHERE ${guard}`).bind(nodeId, today, nodeId, from, activeCount),
    // The state change runs last: the guard above must still see the old state.
    db.prepare(`UPDATE nodes SET state = 'active' WHERE id = ? AND ${guard}`).bind(nodeId, nodeId, from, activeCount),
  ]);
  return saved(results[1]);
}

/** Shelves an active node and closes its span today. Saves nothing if it isn't active any more. */
export async function saveShelve(db: D1Database, input: { nodeId: number; today: string }): Promise<{ saved: boolean }> {
  const { nodeId, today } = input;
  const guard = "(SELECT state FROM nodes WHERE id = ?) = 'active'";
  const results = await db.batch([
    db.prepare(`UPDATE active_spans SET to_day = ? WHERE node_id = ? AND to_day IS NULL AND ${guard}`).bind(today, nodeId, nodeId),
    db.prepare("UPDATE nodes SET state = 'shelved' WHERE id = ? AND state = 'active'").bind(nodeId),
  ]);
  return saved(results[1]);
}

/**
 * Finishes an active node as src/game/ decided: its XP event if any, the next
 * level unlocked if any, its span closed today, and the node done. Saves
 * nothing if it isn't active any more, so its XP is never given twice.
 */
export async function saveFinish(
  db: D1Database,
  input: { nodeId: number; today: string; now: Date; xp: XpAward | null; unlocks: number | null },
): Promise<{ saved: boolean }> {
  const { nodeId, today, now, xp, unlocks } = input;
  const guard = "(SELECT state FROM nodes WHERE id = ?) = 'active'";
  const statements: D1PreparedStatement[] = [];
  if (xp !== null) {
    statements.push(
      db
        .prepare(`INSERT INTO xp_events (node_id, amount, reason, created_at) SELECT ?, ?, ?, ? WHERE ${guard}`)
        .bind(xp.nodeId, xp.amount, xp.reason, now.toISOString(), nodeId),
    );
  }
  if (unlocks !== null) {
    statements.push(db.prepare(`UPDATE nodes SET state = 'available' WHERE id = ? AND state = 'locked' AND ${guard}`).bind(unlocks, nodeId));
  }
  statements.push(
    db.prepare(`UPDATE active_spans SET to_day = ? WHERE node_id = ? AND to_day IS NULL AND ${guard}`).bind(today, nodeId, nodeId),
    db.prepare("UPDATE nodes SET state = 'done' WHERE id = ? AND state = 'active'").bind(nodeId),
  );
  const results = await db.batch(statements);
  return saved(results[results.length - 1]);
}
