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
