import { DEFAULT_TIME_ZONE } from "./config";

// Local dates are `YYYY-MM-DD` strings. Arithmetic on them runs in UTC, where
// every day is 24 hours long, so daylight-saving changes can't shift a day.

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function isRealDate(value: string): boolean {
  const match = LOCAL_DATE.exec(value);
  if (match === null) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.toISOString().slice(0, 10) === value;
}

/** True for a real calendar date written `YYYY-MM-DD`. */
export function isLocalDate(value: unknown): value is string {
  return typeof value === "string" && isRealDate(value);
}

/** The same date back, or a RangeError if it isn't a real `YYYY-MM-DD` date. */
export function requireLocalDate(day: string): string {
  if (!isRealDate(day)) throw new RangeError(`Not a YYYY-MM-DD date: ${day}`);
  return day;
}

function toUtcMs(day: string): number {
  return Date.parse(`${requireLocalDate(day)}T00:00:00Z`);
}

// The player's time zone, from the TIME_ZONE var. One deploy has one value, so
// src/routes/timezone.ts sets it at the start of each request and every
// `localDate` call in that request reads the same zone.
let playerZone: string = DEFAULT_TIME_ZONE;

/** True for a time zone name `Intl` knows, like "America/Chicago" or "UTC". */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Sets the zone `localDate` uses by default. Throws a RangeError for an unknown zone. */
export function setTimeZone(value: string): void {
  if (!isTimeZone(value)) throw new RangeError("Not a time zone");
  playerZone = value;
}

/** The zone `localDate` uses by default. */
export function timeZone(): string {
  return playerZone;
}

/** The local date of an instant, in the player's time zone unless another is passed. */
export function localDate(instant: Date, timeZone: string = playerZone): string {
  if (Number.isNaN(instant.getTime())) throw new RangeError("Not a valid instant");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): string => {
    const found = parts.find((p) => p.type === type);
    if (found === undefined) throw new RangeError(`No ${type} in the formatted date`);
    return found.value;
  };
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The date `days` after `day` (before, if negative). */
export function addDays(day: string, days: number): string {
  if (!Number.isInteger(days)) throw new RangeError(`Not a whole number of days: ${String(days)}`);
  return new Date(toUtcMs(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}
