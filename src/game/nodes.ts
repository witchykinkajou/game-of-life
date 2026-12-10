import type { AreaMode } from "./areas";
import { ACTIVE_CAP } from "./config";
import { xpForFinishing, type XpAward } from "./xp";

// Node states and moves, from game-rules.md § Node states:
// locked → available → active → done, and active → shelved → active.
export const NODE_STATES = ["locked", "available", "active", "shelved", "done"] as const;

export type NodeState = (typeof NODE_STATES)[number];

export function isNodeState(value: unknown): value is NodeState {
  return NODE_STATES.some((state) => state === value);
}

export type RefusalReason = "at-cap" | "locked" | "already-active" | "already-done" | "not-active";

export interface Refusal {
  ok: false;
  reason: RefusalReason;
  message: string;
}

const REFUSALS: Record<Exclude<RefusalReason, "not-active">, Refusal> = {
  "at-cap": { ok: false, reason: "at-cap", message: `You have ${String(ACTIVE_CAP)} active. Finish or shelve one first.` },
  locked: { ok: false, reason: "locked", message: "Finish the level before this one first." },
  "already-active": { ok: false, reason: "already-active", message: "This one is already active." },
  "already-done": { ok: false, reason: "already-done", message: "This one is already done." },
};

/** Start an available or shelved node, unless 3 are already active (invariant 5). */
export function startNode(state: NodeState, activeCount: number): { ok: true; state: "active" } | Refusal {
  if (!Number.isInteger(activeCount) || activeCount < 0) {
    throw new RangeError(`Active count must be a whole number, 0 or more: ${String(activeCount)}`);
  }
  switch (state) {
    case "locked":
      return REFUSALS.locked;
    case "active":
      return REFUSALS["already-active"];
    case "done":
      return REFUSALS["already-done"];
    case "available":
    case "shelved":
      return activeCount >= ACTIVE_CAP ? REFUSALS["at-cap"] : { ok: true, state: "active" };
  }
}

/** Shelve an active node. Everything it counted stays. */
export function shelveNode(state: NodeState): { ok: true; state: "shelved" } | Refusal {
  if (state === "active") return { ok: true, state: "shelved" };
  if (state === "done") return REFUSALS["already-done"];
  return { ok: false, reason: "not-active", message: "Only an active node can be shelved." };
}

/** One level of a branch, as finishing needs to see it. */
export interface BranchLevel {
  id: number;
  position: number;
  state: NodeState;
}

export interface Finished {
  ok: true;
  state: "done";
  /** The XP event to save, or null in an effort or undecided area. */
  xp: XpAward | null;
  /** The level that becomes available, or null. It never becomes active by itself. */
  unlocks: number | null;
}

/** The level after `position` in a branch: the lowest position above it, or null after the goal. */
export function nextLevel(branch: readonly BranchLevel[], position: number): BranchLevel | null {
  let next: BranchLevel | null = null;
  for (const level of branch) {
    if (level.position > position && (next === null || level.position < next.position)) next = level;
  }
  return next;
}

/**
 * Finish an active node: it becomes done (final), a full area gives its XP,
 * and the next locked level in the branch becomes available.
 */
export function finishNode(input: {
  node: BranchLevel & { xp: number | null };
  areaMode: AreaMode;
  branch: readonly BranchLevel[];
}): Finished | Refusal {
  const { node, areaMode, branch } = input;
  if (node.state === "done") return REFUSALS["already-done"];
  if (node.state !== "active") return { ok: false, reason: "not-active", message: "Start this one before finishing it." };
  const next = nextLevel(branch, node.position);
  return {
    ok: true,
    state: "done",
    xp: xpForFinishing(node, areaMode),
    unlocks: next !== null && next.state === "locked" ? next.id : null,
  };
}

/** States for a new branch: the first level available, the rest locked. Never active (invariant 5). */
export function initialStates(levelCount: number): NodeState[] {
  if (!Number.isInteger(levelCount) || levelCount < 1) {
    throw new RangeError(`A branch needs 1 or more levels: ${String(levelCount)}`);
  }
  return Array.from({ length: levelCount }, (_, index): NodeState => (index === 0 ? "available" : "locked"));
}
