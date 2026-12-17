import { describe, expect, it } from "vitest";
import { ACTIVE_CAP, LEVEL_XP_STEP, MAX_WINDOW_DAYS, NODE_XP_SIZES, DEFAULT_TIME_ZONE } from "../../src/game/config";

// The placeholder numbers in game-rules.md § XP and levels, until the maintainer decides (B-146).
describe("config", () => {
  it("falls back to America/New_York when TIME_ZONE is left out", () => {
    expect(DEFAULT_TIME_ZONE).toBe("America/New_York");
  });

  it("caps active nodes at 3", () => {
    expect(ACTIVE_CAP).toBe(3);
  });

  it("allows a rolling window of at most 28 days", () => {
    expect(MAX_WINDOW_DAYS).toBe(28);
  });

  it("suggests node XP of 20, 40, 80 and 150", () => {
    expect(NODE_XP_SIZES).toEqual({ oneWeekStep: 20, twoWeekStep: 40, fourWeekStep: 80, goalNode: 150 });
  });

  it("steps the level curve by 50", () => {
    expect(LEVEL_XP_STEP).toBe(50);
  });
});
