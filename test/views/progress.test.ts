import { describe, expect, it } from "vitest";
import { progressWords, quietWords, spanWords, startedWords, weekWords } from "../../src/views/progress";

describe("progressWords", () => {
  it("says a rolling target as days in the window", () => {
    expect(progressWords({ kind: "rolling", done: 2, needed: 3, windowDays: 7, met: false })).toBe("2 of the last 7 days");
    expect(progressWords({ kind: "rolling", done: 4, needed: 3, windowDays: 7, met: true })).toBe("4 of the last 7 days");
    expect(progressWords({ kind: "rolling", done: 0, needed: 1, windowDays: 1, met: false })).toBe("0 of the last 1 day");
  });

  it("says a total target as a count of its number, never past it", () => {
    expect(progressWords({ kind: "total", done: 0, needed: 6, met: false })).toBe("0 of 6");
    expect(progressWords({ kind: "total", done: 6, needed: 6, met: true })).toBe("6 of 6");
    expect(progressWords({ kind: "total", done: 9, needed: 6, met: true })).toBe("6 of 6");
  });
});

describe("startedWords", () => {
  it("says today, yesterday, or how many days ago", () => {
    expect(startedWords("2027-01-04", "2027-01-04")).toBe("Started today");
    expect(startedWords("2027-01-03", "2027-01-04")).toBe("Started yesterday");
    expect(startedWords("2026-12-23", "2027-01-04")).toBe("Started 12 days ago");
  });

  it("counts across a daylight-saving change as whole days", () => {
    expect(startedWords("2027-03-13", "2027-03-15")).toBe("Started 2 days ago");
  });
});

describe("Sunday review words", () => {
  it("says a tracker's week in plain words", () => {
    expect(weekWords("Walked 20 minutes", 4)).toBe("Walked 20 minutes: 4 of the last 7 days");
  });

  it("says whole weeks as weeks, other spans as days", () => {
    expect(spanWords(7)).toBe("1 week");
    expect(spanWords(14)).toBe("2 weeks");
    expect(spanWords(10)).toBe("10 days");
  });

  it("calls only a full-game level stalled", () => {
    expect(quietWords({ scored: true, reason: "no-progress" })).toBe("Stalled: no progress on its target for 2 weeks.");
    expect(quietWords({ scored: true, reason: "no-target" })).toBe("Stalled: active 2 weeks with no target.");
    expect(quietWords({ scored: false, reason: "no-progress" })).toBe("No check-ins on this one for 2 weeks.");
    expect(quietWords({ scored: false, reason: "no-target" })).toBe("Active 2 weeks, with nothing to count.");
  });

  it("effort areas are never scored: an unscored level's words have no stall or score in them", () => {
    for (const reason of ["no-progress", "no-target"] as const) {
      expect(quietWords({ scored: false, reason }).toLowerCase()).not.toMatch(/stall|xp|points|score|%/);
    }
  });
});
