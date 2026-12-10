import { describe, expect, it } from "vitest";
import { localDate } from "../../src/game/dates";
import * as targets from "../../src/game/targets";
import { checkTarget, targetProgress, type ActiveSpan, type Target } from "../../src/game/targets";

const today = "2027-01-20";
const fiveOfSeven: Target = { kind: "rolling", count: 5, windowDays: 7 };
const activeSinceNewYear: ActiveSpan[] = [{ from: "2027-01-01", to: null }];

describe("rolling targets", () => {
  it("counts a check-in made today", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: [today], today, activeSpans: activeSinceNewYear }).done).toBe(1);
  });

  it("counts a check-in W-1 days ago, the oldest day in the window", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: ["2027-01-14"], today, activeSpans: activeSinceNewYear }).done).toBe(1);
  });

  it("leaves out a check-in exactly W days ago", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: ["2027-01-13"], today, activeSpans: activeSinceNewYear }).done).toBe(0);
  });

  it("leaves out days after today", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: ["2027-01-21"], today, activeSpans: activeSinceNewYear }).done).toBe(0);
  });

  it("counts a day once even if it shows up twice", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: [today, today], today, activeSpans: activeSinceNewYear }).done).toBe(1);
  });

  it("is met once the count reaches the target, not before", () => {
    const four = ["2027-01-16", "2027-01-17", "2027-01-18", "2027-01-19"];
    expect(targetProgress({ target: fiveOfSeven, checkinDays: four, today, activeSpans: activeSinceNewYear })).toEqual({
      kind: "rolling",
      done: 4,
      needed: 5,
      windowDays: 7,
      met: false,
    });
    expect(targetProgress({ target: fiveOfSeven, checkinDays: [...four, today], today, activeSpans: activeSinceNewYear }).met).toBe(true);
  });

  it("counts the window across a month and year end", () => {
    const target: Target = { kind: "rolling", count: 3, windowDays: 7 };
    const days = ["2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"];
    const spans: ActiveSpan[] = [{ from: "2026-12-20", to: null }];
    expect(targetProgress({ target, checkinDays: days, today: "2027-01-01", activeSpans: spans }).done).toBe(3);
  });

  it("leaves out check-ins in the window from before the node was first started", () => {
    const spans: ActiveSpan[] = [{ from: "2027-01-19", to: null }];
    const days = ["2027-01-15", "2027-01-18", "2027-01-19", today];
    expect(targetProgress({ target: fiveOfSeven, checkinDays: days, today, activeSpans: spans }).done).toBe(2);
  });
});

describe("rolling window edges at midnight in Detroit", () => {
  // Now is 23:59 on 15 January in Detroit (04:59 UTC on the 16th), W = 7.
  const now = new Date("2027-01-16T04:59:00Z");
  const target: Target = { kind: "rolling", count: 5, windowDays: 7 };

  it("counts a check-in at 00:01 on the oldest day in the window", () => {
    const day = localDate(new Date("2027-01-09T05:01:00Z"));
    expect(targetProgress({ target, checkinDays: [day], today: localDate(now), activeSpans: activeSinceNewYear }).done).toBe(1);
  });

  it("leaves out a check-in at 23:59 the day before the window", () => {
    const day = localDate(new Date("2027-01-09T04:59:00Z"));
    expect(targetProgress({ target, checkinDays: [day], today: localDate(now), activeSpans: activeSinceNewYear }).done).toBe(0);
  });

  it("counts a check-in at 23:59 tonight as today", () => {
    expect(targetProgress({ target, checkinDays: [localDate(now)], today: localDate(now), activeSpans: activeSinceNewYear }).done).toBe(1);
  });
});

describe("empty", () => {
  it("no check-ins at all: 0 done, not met", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: [], today, activeSpans: activeSinceNewYear })).toEqual({
      kind: "rolling",
      done: 0,
      needed: 5,
      windowDays: 7,
      met: false,
    });
    expect(targetProgress({ target: { kind: "total", count: 3 }, checkinDays: [], today, activeSpans: activeSinceNewYear })).toEqual({
      kind: "total",
      done: 0,
      needed: 3,
      met: false,
    });
  });
});

describe("data never earns XP by itself: a met target neither finishes the node nor creates XP", () => {
  it("returns counts only, with no state and no XP, even when met", () => {
    const met = targetProgress({ target: { kind: "total", count: 1 }, checkinDays: [today], today, activeSpans: activeSinceNewYear });
    expect(met.met).toBe(true);
    expect(Object.keys(met).sort()).toEqual(["done", "kind", "met", "needed"]);
  });

  it("the targets module has no way to finish a node or award XP", () => {
    expect(Object.keys(targets).sort()).toEqual(["checkTarget", "targetProgress"]);
  });
});

describe("total targets", () => {
  const tenTotal: Target = { kind: "total", count: 10 };

  it("counts from the day the node started, that day included", () => {
    const days = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-20"];
    const spans: ActiveSpan[] = [{ from: "2027-01-05", to: null }];
    expect(targetProgress({ target: tenTotal, checkinDays: days, today, activeSpans: spans })).toEqual({
      kind: "total",
      done: 3,
      needed: 10,
      met: false,
    });
  });

  it("leaves out days after today and counts a day once", () => {
    const days = ["2027-01-10", "2027-01-10", "2027-01-21"];
    expect(targetProgress({ target: tenTotal, checkinDays: days, today, activeSpans: activeSinceNewYear }).done).toBe(1);
  });

  it("is met once the count reaches the target", () => {
    const target: Target = { kind: "total", count: 2 };
    const spans: ActiveSpan[] = [{ from: "2027-01-05", to: null }];
    expect(targetProgress({ target, checkinDays: ["2027-01-06", "2027-01-12"], today, activeSpans: spans }).met).toBe(true);
  });
});

describe("shelving", () => {
  // Active 1 to 5 January, shelved 6 to 9, started again on the 10th.
  const spans: ActiveSpan[] = [
    { from: "2027-01-01", to: "2027-01-05" },
    { from: "2027-01-10", to: null },
  ];

  it("a check-in while the node was shelved doesn't count", () => {
    const total: Target = { kind: "total", count: 10 };
    expect(targetProgress({ target: total, checkinDays: ["2027-01-07"], today: "2027-01-12", activeSpans: spans }).done).toBe(0);
    const rolling: Target = { kind: "rolling", count: 3, windowDays: 7 };
    expect(targetProgress({ target: rolling, checkinDays: ["2027-01-07"], today: "2027-01-12", activeSpans: spans }).done).toBe(0);
  });

  it("the shelving day and the restart day both count", () => {
    const total: Target = { kind: "total", count: 10 };
    const days = ["2027-01-05", "2027-01-10"];
    expect(targetProgress({ target: total, checkinDays: days, today: "2027-01-12", activeSpans: spans }).done).toBe(2);
  });

  it("starting again picks up the count from before the shelf", () => {
    const total: Target = { kind: "total", count: 10 };
    const days = ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-11"];
    expect(targetProgress({ target: total, checkinDays: days, today: "2027-01-12", activeSpans: spans }).done).toBe(4);
  });

  it("a shelved node counts nothing new while it waits", () => {
    const shelved: ActiveSpan[] = [{ from: "2027-01-01", to: "2027-01-05" }];
    const total: Target = { kind: "total", count: 10 };
    const days = ["2027-01-02", "2027-01-08", "2027-01-09"];
    expect(targetProgress({ target: total, checkinDays: days, today: "2027-01-12", activeSpans: shelved }).done).toBe(1);
  });

  it("a node never started counts nothing", () => {
    expect(targetProgress({ target: fiveOfSeven, checkinDays: [today], today, activeSpans: [] }).done).toBe(0);
  });
});

describe("no streaks: missing a day never resets progress", () => {
  it("a rolling count only loses days that leave the window, never because of a gap", () => {
    const target: Target = { kind: "rolling", count: 5, windowDays: 14 };
    const before = ["2027-01-08", "2027-01-09", "2027-01-10"];
    const after = [...before, "2027-01-15"];
    expect(targetProgress({ target, checkinDays: before, today: "2027-01-14", activeSpans: activeSinceNewYear }).done).toBe(3);
    expect(targetProgress({ target, checkinDays: after, today: "2027-01-15", activeSpans: activeSinceNewYear }).done).toBe(4);
  });

  it("a total count keeps every day through a gap of weeks", () => {
    const target: Target = { kind: "total", count: 10 };
    const days = ["2027-01-02", "2027-01-03", "2027-02-20"];
    expect(targetProgress({ target, checkinDays: days, today: "2027-02-20", activeSpans: activeSinceNewYear }).done).toBe(3);
  });
});

describe("bad input", () => {
  it("refuses a check-in day or today that isn't a real YYYY-MM-DD date", () => {
    expect(() => targetProgress({ target: fiveOfSeven, checkinDays: ["2027-1-5"], today, activeSpans: activeSinceNewYear })).toThrow(RangeError);
    expect(() => targetProgress({ target: fiveOfSeven, checkinDays: [], today: "2027-02-30", activeSpans: activeSinceNewYear })).toThrow(RangeError);
    expect(() =>
      targetProgress({ target: fiveOfSeven, checkinDays: [], today, activeSpans: [{ from: "2027-01-32", to: null }] }),
    ).toThrow(RangeError);
  });

  it("refuses an invalid target", () => {
    expect(() =>
      targetProgress({ target: { kind: "total", count: 0 }, checkinDays: [], today, activeSpans: activeSinceNewYear }),
    ).toThrow(RangeError);
  });
});

describe("checkTarget", () => {
  it("accepts a rolling target with a window from 1 to 28 days", () => {
    for (const windowDays of [1, 7, 28]) {
      expect(checkTarget({ kind: "rolling", count: 1, windowDays }).ok).toBe(true);
    }
  });

  it("accepts a total target of 1 or more", () => {
    expect(checkTarget({ kind: "total", count: 1 }).ok).toBe(true);
    expect(checkTarget({ kind: "total", count: 40 }).ok).toBe(true);
  });

  it("refuses a count below 1 or a fractional count", () => {
    for (const count of [0, -1, 2.5]) {
      expect(checkTarget({ kind: "total", count })).toMatchObject({ ok: false, reason: "bad-count" });
      expect(checkTarget({ kind: "rolling", count, windowDays: 7 })).toMatchObject({ ok: false, reason: "bad-count" });
    }
  });

  it("refuses a window under 1 day, over 28 days or fractional", () => {
    for (const windowDays of [0, 29, 7.5]) {
      expect(checkTarget({ kind: "rolling", count: 1, windowDays })).toMatchObject({ ok: false, reason: "bad-window" });
    }
  });

  it("refuses a rolling count bigger than its window, which could never be met", () => {
    expect(checkTarget({ kind: "rolling", count: 8, windowDays: 7 })).toMatchObject({ ok: false, reason: "count-over-window" });
    expect(checkTarget({ kind: "rolling", count: 7, windowDays: 7 }).ok).toBe(true);
  });

  it("gives a plain message with each refusal", () => {
    const result = checkTarget({ kind: "rolling", count: 8, windowDays: 7 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe("A target can't ask for more days than its window has.");
  });
});
