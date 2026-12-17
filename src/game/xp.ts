import type { AreaMode } from "./areas";
import { LEVEL_XP_STEP } from "./config";

/** One award of XP. The route that saves it adds the time. */
export interface XpAward {
  nodeId: number;
  amount: number;
  reason: "node-finished";
}

/**
 * The XP event for finishing a node, or null. Only `full` areas are scored
 * (invariant 1; `undecided` behaves as `effort`). A full node with no XP, or 0,
 * gives no event rather than a zero one (invariant 2).
 */
export function xpForFinishing(node: { id: number; xp: number | null }, areaMode: AreaMode): XpAward | null {
  if (node.xp !== null && (!Number.isInteger(node.xp) || node.xp < 0)) {
    throw new RangeError(`Node XP must be a whole number, 0 or more: ${String(node.xp)}`);
  }
  if (areaMode !== "full" || node.xp === null || node.xp === 0) return null;
  return { nodeId: node.id, amount: node.xp, reason: "node-finished" };
}

/**
 * The XP a screen may show for an amount earned in an area: only a full area
 * is scored (invariant 1), even if the amount was earned before its mode changed.
 */
export function xpShown(amount: number | null, areaMode: AreaMode): number | null {
  return areaMode === "full" ? amount : null;
}

/** Total XP: the sum of every event. Refuses an event of zero or less (invariant 2). */
export function totalXp(events: readonly { amount: number }[]): number {
  let total = 0;
  for (const { amount } of events) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new RangeError(`An XP event must be a whole number above 0: ${String(amount)}`);
    }
    total += amount;
  }
  return total;
}

/** Total XP at which a level is reached. Everyone starts at level 1. */
export function xpToReachLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1) throw new RangeError(`Not a level: ${String(level)}`);
  return LEVEL_XP_STEP * level * (level - 1);
}

export interface LevelProgress {
  level: number;
  xp: number;
  levelStartsAt: number;
  nextLevelAt: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
}

/** The character level for a total, and how far into it. Computed, never stored, so it can't drop. */
export function levelProgress(xp: number): LevelProgress {
  if (!Number.isInteger(xp) || xp < 0) throw new RangeError(`Total XP must be a whole number, 0 or more: ${String(xp)}`);
  let level = 1;
  while (xpToReachLevel(level + 1) <= xp) level += 1;
  const levelStartsAt = xpToReachLevel(level);
  const nextLevelAt = xpToReachLevel(level + 1);
  return { level, xp, levelStartsAt, nextLevelAt, xpIntoLevel: xp - levelStartsAt, xpToNextLevel: nextLevelAt - xp };
}
