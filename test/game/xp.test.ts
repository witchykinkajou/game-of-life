import { describe, expect, it } from "vitest";
import { finishNode, type BranchLevel } from "../../src/game/nodes";
import { levelProgress, totalXp, xpForFinishing, xpShown, xpToReachLevel } from "../../src/game/xp";

const branch: BranchLevel[] = [
  { id: 21, position: 1, state: "active" },
  { id: 22, position: 2, state: "locked" },
];

describe("xpForFinishing", () => {
  it("gives a full node one XP event with the node's XP", () => {
    expect(xpForFinishing({ id: 21, xp: 40 }, "full")).toEqual({ nodeId: 21, amount: 40, reason: "node-finished" });
  });

  it("gives no event for a full node with no XP or 0 XP", () => {
    expect(xpForFinishing({ id: 21, xp: null }, "full")).toBeNull();
    expect(xpForFinishing({ id: 21, xp: 0 }, "full")).toBeNull();
  });

  it("refuses node XP that is negative or fractional", () => {
    expect(() => xpForFinishing({ id: 21, xp: -20 }, "full")).toThrow(RangeError);
    expect(() => xpForFinishing({ id: 21, xp: 12.5 }, "full")).toThrow(RangeError);
  });

  it("is what finishNode returns for a full node", () => {
    const result = finishNode({ node: { id: 21, position: 1, state: "active", xp: 40 }, areaMode: "full", branch });
    expect(result).toEqual({ ok: true, state: "done", unlocks: 22, xp: { nodeId: 21, amount: 40, reason: "node-finished" } });
  });
});

describe("effort areas are never scored: finishing an effort node adds no XP event", () => {
  it("gives nothing for an effort node, even one that carries an XP number", () => {
    expect(xpForFinishing({ id: 21, xp: 40 }, "effort")).toBeNull();
    const result = finishNode({ node: { id: 21, position: 1, state: "active", xp: 40 }, areaMode: "effort", branch });
    expect(result).toMatchObject({ ok: true, state: "done", unlocks: 22, xp: null });
  });

  it("gives nothing for an undecided node, which behaves as effort", () => {
    expect(xpForFinishing({ id: 21, xp: 40 }, "undecided")).toBeNull();
    const result = finishNode({ node: { id: 21, position: 1, state: "active", xp: 40 }, areaMode: "undecided", branch });
    expect(result).toMatchObject({ ok: true, state: "done", unlocks: 22, xp: null });
  });
});

describe("effort areas are never scored: XP earned is shown only in a full area", () => {
  it("shows an amount in a full area", () => {
    expect(xpShown(150, "full")).toBe(150);
    expect(xpShown(null, "full")).toBeNull();
  });

  it("shows nothing in an effort or undecided area, even an amount earned before its mode changed", () => {
    expect(xpShown(150, "effort")).toBeNull();
    expect(xpShown(150, "undecided")).toBeNull();
  });
});

describe("XP never goes down: every XP event is greater than zero", () => {
  it("never returns an event of zero or less, for any mode or node XP", () => {
    for (const areaMode of ["full", "effort", "undecided"] as const) {
      for (const xp of [null, 0, 1, 20, 40, 80, 150]) {
        const award = xpForFinishing({ id: 21, xp }, areaMode);
        if (award !== null) expect(award.amount).toBeGreaterThan(0);
      }
    }
  });

  it("refuses to total an event of zero or less", () => {
    expect(() => totalXp([{ amount: 20 }, { amount: 0 }])).toThrow(RangeError);
    expect(() => totalXp([{ amount: -40 }])).toThrow(RangeError);
  });
});

describe("XP never goes down: the level never drops as XP events are added", () => {
  it("raises total XP and keeps or raises the level with every event", () => {
    const awards = [20, 20, 40, 150, 80, 20, 40, 150, 150, 80, 20, 40, 150, 80, 150].map((amount) => ({ amount }));
    let lastTotal = 0;
    let lastLevel = levelProgress(0).level;
    for (let count = 1; count <= awards.length; count += 1) {
      const total = totalXp(awards.slice(0, count));
      const { level } = levelProgress(total);
      expect(total).toBeGreaterThan(lastTotal);
      expect(level).toBeGreaterThanOrEqual(lastLevel);
      lastTotal = total;
      lastLevel = level;
    }
    expect(lastLevel).toBeGreaterThan(1);
  });
});

describe("totalXp", () => {
  it("is 0 with no events and the sum otherwise", () => {
    expect(totalXp([])).toBe(0);
    expect(totalXp([{ amount: 20 }, { amount: 150 }])).toBe(170);
  });
});

describe("level curve", () => {
  it("reaches level L at 50 x L x (L - 1) total XP", () => {
    expect([1, 2, 3, 4, 5].map(xpToReachLevel)).toEqual([0, 100, 300, 600, 1000]);
  });

  it("refuses a level below 1 or fractional", () => {
    expect(() => xpToReachLevel(0)).toThrow(RangeError);
    expect(() => xpToReachLevel(1.5)).toThrow(RangeError);
  });

  it("puts 0, 99, 100, 299, 300, 600 and 1000 XP at the right level", () => {
    const levels = [0, 99, 100, 299, 300, 600, 1000].map((xp) => levelProgress(xp).level);
    expect(levels).toEqual([1, 1, 2, 2, 3, 4, 5]);
  });

  it("gives XP into the level and XP to the next", () => {
    expect(levelProgress(0)).toEqual({ level: 1, xp: 0, levelStartsAt: 0, nextLevelAt: 100, xpIntoLevel: 0, xpToNextLevel: 100 });
    expect(levelProgress(99)).toEqual({ level: 1, xp: 99, levelStartsAt: 0, nextLevelAt: 100, xpIntoLevel: 99, xpToNextLevel: 1 });
    expect(levelProgress(100)).toEqual({ level: 2, xp: 100, levelStartsAt: 100, nextLevelAt: 300, xpIntoLevel: 0, xpToNextLevel: 200 });
    expect(levelProgress(299)).toEqual({ level: 2, xp: 299, levelStartsAt: 100, nextLevelAt: 300, xpIntoLevel: 199, xpToNextLevel: 1 });
    expect(levelProgress(1000)).toEqual({ level: 5, xp: 1000, levelStartsAt: 1000, nextLevelAt: 1500, xpIntoLevel: 0, xpToNextLevel: 500 });
  });

  it("stays right far up the curve", () => {
    expect(levelProgress(xpToReachLevel(40)).level).toBe(40);
    expect(levelProgress(xpToReachLevel(40) - 1).level).toBe(39);
  });

  it("refuses a negative or fractional total", () => {
    expect(() => levelProgress(-1)).toThrow(RangeError);
    expect(() => levelProgress(10.5)).toThrow(RangeError);
  });
});
