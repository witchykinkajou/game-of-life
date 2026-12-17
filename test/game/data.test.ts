import { describe, expect, it } from "vitest";
import * as data from "../../src/game/data";
import { checkinsFromEvents, ruleMatches, type DataRule, type NormalizedEvent } from "../../src/game/data";

// Data rules (B-164): the one path from a data source's events to check-ins.

const gym: DataRule = { source: "calendar", match: "Gym", minMinutes: null, trackerId: 1 };
const run: DataRule = { source: "strava", match: "Run", minMinutes: null, trackerId: 2 };

// Noon in Detroit on 2027-01-04 (EST, UTC-5).
const noon = new Date("2027-01-04T17:00:00Z");

function event(title: string, start = noon, minutes = 60): NormalizedEvent {
  return { source: "calendar", title, start, minutes };
}

function workout(type: string, start = noon, minutes = 30): NormalizedEvent {
  return { source: "strava", type, start, minutes };
}

describe("matching a calendar event's title", () => {
  it("matches when the title contains the rule's words", () => {
    expect(checkinsFromEvents([event("Gym with a friend")], [gym])).toEqual([{ trackerId: 1, day: "2027-01-04", source: "calendar" }]);
    expect(ruleMatches(gym, event("Morning gym"))).toBe(true);
    expect(ruleMatches(gym, event("Dentist"))).toBe(false);
  });

  it("ignores capitals on both sides, and spaces around the rule's words", () => {
    expect(ruleMatches(gym, event("GYM"))).toBe(true);
    expect(ruleMatches({ ...gym, match: "  gYm " }, event("Leg day at the gym"))).toBe(true);
  });

  it("never matches an event from another source", () => {
    expect(ruleMatches(gym, workout("Gym"))).toBe(false);
    expect(ruleMatches(run, event("Run"))).toBe(false);
  });
});

describe("matching a Strava workout's type", () => {
  it("matches the type exactly, capitals aside", () => {
    expect(checkinsFromEvents([workout("run")], [run])).toEqual([{ trackerId: 2, day: "2027-01-04", source: "strava" }]);
    expect(ruleMatches(run, workout("Run"))).toBe(true);
    // A trail run is its own type: a rule for Run doesn't take it.
    expect(ruleMatches(run, workout("TrailRun"))).toBe(false);
    expect(ruleMatches(run, workout("Ride"))).toBe(false);
  });
});

describe("minimum minutes", () => {
  const longGym: DataRule = { ...gym, minMinutes: 30 };

  it("takes an event as long as the minimum or longer, and nothing shorter", () => {
    expect(ruleMatches(longGym, event("Gym", noon, 30))).toBe(true);
    expect(ruleMatches(longGym, event("Gym", noon, 90))).toBe(true);
    expect(ruleMatches(longGym, event("Gym", noon, 29))).toBe(false);
    expect(checkinsFromEvents([event("Gym", noon, 20)], [longGym])).toEqual([]);
  });

  it("with no minimum, a zero-minute event still counts", () => {
    expect(ruleMatches(gym, event("Gym", noon, 0))).toBe(true);
  });
});

describe("one per tracker per day", () => {
  it("two matching events the same day give one check-in", () => {
    const evening = new Date("2027-01-04T23:30:00Z");
    expect(checkinsFromEvents([event("Gym"), event("Gym again", evening)], [gym])).toEqual([
      { trackerId: 1, day: "2027-01-04", source: "calendar" },
    ]);
  });

  it("two rules for one tracker, both matching, give one check-in, from the first event", () => {
    const sameTracker: DataRule = { ...run, trackerId: 1 };
    expect(checkinsFromEvents([event("Gym"), workout("Run")], [gym, sameTracker])).toEqual([
      { trackerId: 1, day: "2027-01-04", source: "calendar" },
    ]);
  });

  it("one event can check in two trackers, and the same tracker on two days gives two", () => {
    const lift: DataRule = { ...gym, match: "lift", trackerId: 3 };
    const tomorrow = new Date("2027-01-05T17:00:00Z");
    expect(checkinsFromEvents([event("Gym: lift"), event("Gym", tomorrow)], [gym, lift])).toEqual([
      { trackerId: 1, day: "2027-01-04", source: "calendar" },
      { trackerId: 3, day: "2027-01-04", source: "calendar" },
      { trackerId: 1, day: "2027-01-05", source: "calendar" },
    ]);
  });
});

describe("the day is the local date in Detroit", () => {
  it("an event just after midnight Detroit time counts for the new day, though UTC is the same day", () => {
    // 00:05 on 2027-01-05 in Detroit is 05:05 UTC on 2027-01-05.
    expect(checkinsFromEvents([event("Gym", new Date("2027-01-05T05:05:00Z"))], [gym])[0]?.day).toBe("2027-01-05");
  });

  it("an event late in the evening Detroit time keeps its day, though UTC has moved on", () => {
    // 23:55 on 2027-01-04 in Detroit is 04:55 UTC on 2027-01-05.
    expect(checkinsFromEvents([event("Gym", new Date("2027-01-05T04:55:00Z"))], [gym])[0]?.day).toBe("2027-01-04");
  });
});

describe("no rule, no check-in", () => {
  it("events with no rules give nothing", () => {
    expect(checkinsFromEvents([event("Gym"), workout("Run")], [])).toEqual([]);
  });

  it("no events give nothing", () => {
    expect(checkinsFromEvents([], [gym, run])).toEqual([]);
  });

  it("a rule with only spaces matches nothing", () => {
    expect(ruleMatches({ ...gym, match: "   " }, event("Gym"))).toBe(false);
  });
});

describe("input only a bug can produce", () => {
  it("throws on a negative or missing length, or a bad start", () => {
    expect(() => checkinsFromEvents([event("Gym", noon, -1)], [gym])).toThrow(RangeError);
    expect(() => checkinsFromEvents([event("Gym", noon, Number.NaN)], [gym])).toThrow(RangeError);
    expect(() => checkinsFromEvents([event("Gym", new Date("not a date"))], [gym])).toThrow(RangeError);
  });
});

describe("data never earns XP by itself: a data rule only checks in a tracker", () => {
  it("each result is a tracker, a day and a source, and nothing else", () => {
    const [checkin] = checkinsFromEvents([event("Gym")], [gym]);
    expect(Object.keys(checkin ?? {}).sort()).toEqual(["day", "source", "trackerId"]);
  });

  it("the data module has no way to finish a node or award XP", () => {
    expect(Object.keys(data).sort()).toEqual(["DATA_SOURCES", "checkinsFromEvents", "isDataSource", "ruleMatches"]);
  });
});
