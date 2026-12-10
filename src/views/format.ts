import { requireLocalDate } from "../game/dates";

/** A `YYYY-MM-DD` date in words: "March 1, 2027". */
export function formatDay(day: string): string {
  const date = new Date(`${requireLocalDate(day)}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(date);
}
