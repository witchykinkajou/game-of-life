import type { NodeState } from "./nodes";

// Editing and deleting a branch, from game-rules.md § Editing a branch.
// A started level (active, shelved or done) keeps its target, its XP and its
// place. Only a level nobody has started can be changed in full or removed.

export function isStarted(state: NodeState): boolean {
  return state === "active" || state === "shelved" || state === "done";
}

/** True when a level's target and XP can still change, and it can be removed. */
export function isEditable(state: NodeState): boolean {
  return !isStarted(state);
}

/**
 * States for a branch's levels after an edit, in position order. `null` is a
 * level added by the edit. A started level keeps its state. A level nobody has
 * started is available when it's first or the level before it is done, and
 * locked otherwise: the same rule finishing follows. Nothing becomes active.
 */
export function editedStates(levels: readonly (NodeState | null)[]): NodeState[] {
  if (levels.length === 0) throw new RangeError("A branch needs 1 or more levels: 0");
  const states: NodeState[] = [];
  levels.forEach((state, index) => {
    if (state !== null && isStarted(state)) {
      states.push(state);
      return;
    }
    const before = states[index - 1];
    states.push(before === undefined || before === "done" ? "available" : "locked");
  });
  return states;
}

export type DeleteRefusal = { ok: false; reason: "has-done"; message: string };

export const HAS_DONE_MESSAGE = "This branch has a finished level, so it stays. Its finished levels and their XP never go away.";
export const HAS_DONE_MESSAGE_UNSCORED = "This branch has a finished level, so it stays. Finished levels never go away.";

/**
 * A branch can be deleted until one of its levels is done: a done level is
 * final and its XP never goes away (invariant 2). Active and shelved levels go
 * with the branch, with the days they were active.
 */
export function deleteBranch(levels: readonly NodeState[], scored: boolean): { ok: true } | DeleteRefusal {
  if (levels.includes("done")) return { ok: false, reason: "has-done", message: scored ? HAS_DONE_MESSAGE : HAS_DONE_MESSAGE_UNSCORED };
  return { ok: true };
}
