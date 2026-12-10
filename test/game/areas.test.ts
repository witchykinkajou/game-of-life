import { describe, expect, it } from "vitest";
import { AREA_MODES, isAreaMode, isScored } from "../../src/game/areas";

describe("isAreaMode", () => {
  it("accepts the three modes in game-rules.md", () => {
    expect(AREA_MODES).toEqual(["full", "effort", "undecided"]);
    for (const mode of AREA_MODES) expect(isAreaMode(mode)).toBe(true);
  });

  it("rejects anything else", () => {
    for (const value of ["", "Full", "scored", null, undefined, 1]) expect(isAreaMode(value)).toBe(false);
  });
});

describe("isScored", () => {
  it("effort areas are never scored: only a full area is, and undecided behaves like effort", () => {
    expect(isScored("full")).toBe(true);
    expect(isScored("effort")).toBe(false);
    expect(isScored("undecided")).toBe(false);
  });
});
