import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE } from "../../src/game/config";
import { addDays, daysBetween, isLocalDate, isTimeZone, localDate, requireLocalDate, setTimeZone, timeZone } from "../../src/game/dates";

afterEach(() => {
  setTimeZone(DEFAULT_TIME_ZONE);
});

describe("the player's time zone", () => {
  it("knows IANA names and refuses anything else", () => {
    expect(isTimeZone("America/Chicago")).toBe(true);
    expect(isTimeZone("Europe/London")).toBe(true);
    expect(isTimeZone("UTC")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
    expect(isTimeZone("")).toBe(false);
    expect(isTimeZone(undefined)).toBe(false);
  });

  it("is the default until set, then localDate reads the new zone", () => {
    expect(timeZone()).toBe(DEFAULT_TIME_ZONE);
    const instant = new Date("2027-01-16T03:00:00Z");
    expect(localDate(instant)).toBe("2027-01-15");
    setTimeZone("Europe/London");
    expect(localDate(instant)).toBe("2027-01-16");
  });

  it("refuses an unknown zone and keeps the old one", () => {
    expect(() => {
      setTimeZone("Mars/Olympus");
    }).toThrow(RangeError);
    expect(timeZone()).toBe(DEFAULT_TIME_ZONE);
  });
});

describe("localDate in the default zone, America/New_York", () => {
  it("keeps 23:59 on the same day in winter (EST, UTC-5)", () => {
    expect(localDate(new Date("2027-01-16T04:59:00Z"))).toBe("2027-01-15");
  });

  it("moves 00:01 to the new day in winter", () => {
    expect(localDate(new Date("2027-01-16T05:01:00Z"))).toBe("2027-01-16");
  });

  it("keeps 23:59 on the same day in summer (EDT, UTC-4)", () => {
    expect(localDate(new Date("2027-07-16T03:59:00Z"))).toBe("2027-07-15");
  });

  it("moves 00:01 to the new day in summer", () => {
    expect(localDate(new Date("2027-07-16T04:01:00Z"))).toBe("2027-07-16");
  });

  it("is right on both sides of the spring change (2027-03-14)", () => {
    expect(localDate(new Date("2027-03-14T04:59:00Z"))).toBe("2027-03-13");
    expect(localDate(new Date("2027-03-14T05:01:00Z"))).toBe("2027-03-14");
    expect(localDate(new Date("2027-03-15T03:59:00Z"))).toBe("2027-03-14");
    expect(localDate(new Date("2027-03-15T04:01:00Z"))).toBe("2027-03-15");
  });

  it("is right on both sides of the autumn change (2027-11-07)", () => {
    expect(localDate(new Date("2027-11-07T03:59:00Z"))).toBe("2027-11-06");
    expect(localDate(new Date("2027-11-07T04:01:00Z"))).toBe("2027-11-07");
    expect(localDate(new Date("2027-11-08T04:59:00Z"))).toBe("2027-11-07");
    expect(localDate(new Date("2027-11-08T05:01:00Z"))).toBe("2027-11-08");
  });

  it("takes another time zone when one is passed", () => {
    expect(localDate(new Date("2027-01-16T04:59:00Z"), "UTC")).toBe("2027-01-16");
  });

  it("refuses an invalid instant", () => {
    expect(() => localDate(new Date("not a date"))).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("is not thrown off by the daylight-saving changes", () => {
    expect(addDays("2027-03-13", 1)).toBe("2027-03-14");
    expect(addDays("2027-03-14", 1)).toBe("2027-03-15");
    expect(addDays("2027-11-07", 1)).toBe("2027-11-08");
  });

  it("returns the same day for 0", () => {
    expect(addDays("2027-02-10", 0)).toBe("2027-02-10");
  });

  it("refuses a bad date or a fractional count", () => {
    expect(() => addDays("2027-02-30", 1)).toThrow(RangeError);
    expect(() => addDays("2027-02-10", 1.5)).toThrow(RangeError);
  });
});

describe("daysBetween", () => {
  it("counts whole days from the first date to the second", () => {
    expect(daysBetween("2027-01-01", "2027-01-01")).toBe(0);
    expect(daysBetween("2027-01-01", "2027-01-08")).toBe(7);
    expect(daysBetween("2027-01-08", "2027-01-01")).toBe(-7);
    expect(daysBetween("2026-12-25", "2027-03-31")).toBe(96);
  });

  it("counts the spring and autumn change days as one day each", () => {
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2);
    expect(daysBetween("2027-11-06", "2027-11-08")).toBe(2);
  });

  it("refuses a bad date", () => {
    expect(() => daysBetween("2027-1-5", "2027-01-08")).toThrow(RangeError);
  });
});

describe("isLocalDate", () => {
  it("accepts real dates written YYYY-MM-DD", () => {
    for (const day of ["2027-01-01", "2027-03-31", "2028-02-29", "2026-12-31"]) expect(isLocalDate(day)).toBe(true);
  });

  it("rejects anything else", () => {
    for (const value of ["2026-02-30", "2027-02-29", "2026-1-5", "2026-13-01", "2026-00-10", "", "2027-01-01T00:00:00Z", null, 20270101]) {
      expect(isLocalDate(value)).toBe(false);
    }
  });
});

describe("requireLocalDate", () => {
  it("returns a real date as it is", () => {
    expect(requireLocalDate("2027-03-31")).toBe("2027-03-31");
  });

  it("refuses anything else", () => {
    expect(() => requireLocalDate("2027-04-31")).toThrow(RangeError);
    expect(() => requireLocalDate("31/03/2027")).toThrow(RangeError);
  });
});
