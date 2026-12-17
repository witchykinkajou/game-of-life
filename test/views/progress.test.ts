import { describe, expect, it } from "vitest";
import { progressWords, startedWords } from "../../src/views/progress";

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
