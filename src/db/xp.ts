// XP events: append-only (game-rules.md invariant 2). Written only by a finish, in src/db/nodes.ts.

/** Every XP event's amount, for totalXp. */
export async function listXpAmounts(db: D1Database): Promise<{ amount: number }[]> {
  const { results } = await db.prepare("SELECT amount FROM xp_events ORDER BY id").all();
  return results.map((row) => {
    const { amount } = row;
    if (typeof amount !== "number") throw new TypeError("xp_events: unexpected row shape");
    return { amount };
  });
}

/** The XP events of these nodes, for the Sunday review's finished levels. */
export async function listNodeXp(db: D1Database, nodeIds: readonly number[]): Promise<{ nodeId: number; amount: number }[]> {
  if (nodeIds.length === 0) return [];
  const { results } = await db
    .prepare(`SELECT node_id, amount FROM xp_events WHERE node_id IN (${nodeIds.map(() => "?").join(", ")}) ORDER BY id`)
    .bind(...nodeIds)
    .all();
  return results.map((row) => {
    const { node_id, amount } = row;
    if (typeof node_id !== "number" || typeof amount !== "number") throw new TypeError("xp_events: unexpected row shape");
    return { nodeId: node_id, amount };
  });
}
