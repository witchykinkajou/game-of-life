import { describe, expect, it } from "vitest";
import { finishNode, initialStates, isNodeState, nextLevel, NODE_STATES, shelveNode, startNode, type BranchLevel } from "../../src/game/nodes";

const capMessage = "You have 3 active. Finish or shelve one first.";

describe("node states", () => {
  it("are the five in game-rules.md § Node states", () => {
    expect(NODE_STATES).toEqual(["locked", "available", "active", "shelved", "done"]);
    for (const state of NODE_STATES) expect(isNodeState(state)).toBe(true);
    for (const value of ["", "Active", "paused", "streak", null, 3]) expect(isNodeState(value)).toBe(false);
  });
});

describe("startNode", () => {
  it("starts an available node with 0 or 2 active", () => {
    expect(startNode("available", 0)).toEqual({ ok: true, state: "active" });
    expect(startNode("available", 2)).toEqual({ ok: true, state: "active" });
  });

  it("starts a shelved node again with 0 or 2 active", () => {
    expect(startNode("shelved", 0)).toEqual({ ok: true, state: "active" });
    expect(startNode("shelved", 2)).toEqual({ ok: true, state: "active" });
  });

  it("refuses a locked node", () => {
    expect(startNode("locked", 0)).toEqual({ ok: false, reason: "locked", message: "Finish the level before this one first." });
  });

  it("refuses a node that is already active", () => {
    expect(startNode("active", 1)).toEqual({ ok: false, reason: "already-active", message: "This one is already active." });
  });

  it("refuses a done node: done is final", () => {
    expect(startNode("done", 0)).toEqual({ ok: false, reason: "already-done", message: "This one is already done." });
  });

  it("refuses an active count that isn't a whole number of 0 or more", () => {
    expect(() => startNode("available", -1)).toThrow(RangeError);
    expect(() => startNode("available", 1.5)).toThrow(RangeError);
  });
});

describe("at most 3 active nodes: starting a fourth is refused", () => {
  it("refuses an available node at 3 active, with a message to finish or shelve one", () => {
    expect(startNode("available", 3)).toEqual({ ok: false, reason: "at-cap", message: capMessage });
  });

  it("refuses a shelved node at 3 active", () => {
    expect(startNode("shelved", 3)).toEqual({ ok: false, reason: "at-cap", message: capMessage });
  });

  it("refuses above the cap too", () => {
    expect(startNode("available", 4)).toEqual({ ok: false, reason: "at-cap", message: capMessage });
  });

  it("allows a start again once one is shelved", () => {
    expect(startNode("available", 3).ok).toBe(false);
    const shelved = shelveNode("active");
    expect(shelved).toEqual({ ok: true, state: "shelved" });
    expect(startNode("available", 2)).toEqual({ ok: true, state: "active" });
  });
});

describe("at most 3 active nodes: adding a branch never makes a node active", () => {
  it("makes the first level available and the rest locked", () => {
    expect(initialStates(1)).toEqual(["available"]);
    expect(initialStates(4)).toEqual(["available", "locked", "locked", "locked"]);
  });

  it("never returns an active state, whatever the branch length", () => {
    for (let levels = 1; levels <= 12; levels += 1) expect(initialStates(levels)).not.toContain("active");
  });

  it("refuses a branch with no levels", () => {
    expect(() => initialStates(0)).toThrow(RangeError);
    expect(() => initialStates(2.5)).toThrow(RangeError);
  });
});

describe("shelveNode", () => {
  it("shelves an active node", () => {
    expect(shelveNode("active")).toEqual({ ok: true, state: "shelved" });
  });

  it("refuses anything that isn't active", () => {
    for (const state of ["locked", "available", "shelved"] as const) {
      expect(shelveNode(state)).toEqual({ ok: false, reason: "not-active", message: "Only an active node can be shelved." });
    }
    expect(shelveNode("done")).toEqual({ ok: false, reason: "already-done", message: "This one is already done." });
  });
});

describe("nextLevel", () => {
  const levels: BranchLevel[] = [
    { id: 13, position: 5, state: "locked" },
    { id: 11, position: 1, state: "done" },
    { id: 12, position: 3, state: "available" },
  ];

  it("is the lowest position above, across a gap and whatever the list order", () => {
    expect(nextLevel(levels, 1)).toEqual({ id: 12, position: 3, state: "available" });
    expect(nextLevel(levels, 3)).toEqual({ id: 13, position: 5, state: "locked" });
  });

  it("is null after the goal level", () => {
    expect(nextLevel(levels, 5)).toBeNull();
  });
});

describe("finishNode", () => {
  const branch: BranchLevel[] = [
    { id: 11, position: 1, state: "active" },
    { id: 12, position: 2, state: "locked" },
    { id: 13, position: 3, state: "locked" },
  ];

  it("moves an active node to done", () => {
    const result = finishNode({ node: { id: 11, position: 1, state: "active", xp: 20 }, areaMode: "full", branch });
    expect(result).toMatchObject({ ok: true, state: "done" });
  });

  it("unlocks the next level by position, and nothing else", () => {
    const result = finishNode({ node: { id: 11, position: 1, state: "active", xp: 20 }, areaMode: "full", branch });
    expect(result).toMatchObject({ ok: true, unlocks: 12 });
  });

  it("finds the next level by position, not by list order", () => {
    const shuffled: BranchLevel[] = [
      { id: 13, position: 3, state: "locked" },
      { id: 11, position: 1, state: "active" },
      { id: 12, position: 2, state: "locked" },
    ];
    const result = finishNode({ node: { id: 11, position: 1, state: "active", xp: 20 }, areaMode: "full", branch: shuffled });
    expect(result).toMatchObject({ ok: true, unlocks: 12 });
  });

  it("unlocks nothing after the goal node", () => {
    const result = finishNode({ node: { id: 13, position: 3, state: "active", xp: 150 }, areaMode: "full", branch });
    expect(result).toMatchObject({ ok: true, unlocks: null });
  });

  it("leaves a next level that is already past locked as it is", () => {
    const later: BranchLevel[] = [
      { id: 11, position: 1, state: "active" },
      { id: 12, position: 2, state: "done" },
    ];
    const result = finishNode({ node: { id: 11, position: 1, state: "active", xp: 20 }, areaMode: "full", branch: later });
    expect(result).toMatchObject({ ok: true, unlocks: null });
  });

  it("at most 3 active nodes: finishing a node never starts the next one", () => {
    const result = finishNode({ node: { id: 11, position: 1, state: "active", xp: 20 }, areaMode: "full", branch });
    expect(result).toMatchObject({ ok: true, state: "done", unlocks: 12 });
    // The unlocked level becomes available, never active: the player chooses what to start.
    expect(Object.keys(result).sort()).toEqual(["ok", "state", "unlocks", "xp"]);
  });

  it("refuses a node that isn't active", () => {
    for (const state of ["locked", "available", "shelved"] as const) {
      const result = finishNode({ node: { id: 11, position: 1, state, xp: 20 }, areaMode: "full", branch });
      expect(result).toEqual({ ok: false, reason: "not-active", message: "Start this one before finishing it." });
    }
  });

  it("refuses a done node, so its XP is never given twice", () => {
    const result = finishNode({ node: { id: 11, position: 1, state: "done", xp: 20 }, areaMode: "full", branch });
    expect(result).toEqual({ ok: false, reason: "already-done", message: "This one is already done." });
  });
});
