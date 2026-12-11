import { describe, expect, it } from "vitest";
import { undoCheckIn } from "../../src/game/checkins";

describe("one check-in per tracker per day: a check-in can be removed the same day, never after", () => {
  it("undoes today's check-in", () => {
    expect(undoCheckIn(["2027-01-02", "2027-01-04"], "2027-01-04")).toEqual({ ok: true, day: "2027-01-04" });
  });

  it("refuses when only older days are in", () => {
    expect(undoCheckIn(["2027-01-02", "2027-01-03"], "2027-01-04")).toEqual({
      ok: false,
      reason: "nothing-today",
      message: "Nothing to undo today.",
    });
  });

  it("refuses when nothing is in", () => {
    expect(undoCheckIn([], "2027-01-04")).toMatchObject({ ok: false, reason: "nothing-today" });
  });

  it("refuses a day that isn't a real date: only a bug can send one", () => {
    expect(() => undoCheckIn([], "2027-02-30")).toThrow(RangeError);
  });
});
