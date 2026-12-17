import { localDate } from "./dates";

// Data rules (B-164): the one path from a data source's events to check-ins.
// Calendar and Strava each turn what they pull into normalized events, and
// `checkinsFromEvents` decides which trackers they check in, on which local day.
// A rule only ever checks in a tracker: nothing here knows about XP or nodes
// (game-rules.md invariant 4).

export const DATA_SOURCES = ["calendar", "strava"] as const;
export type DataSource = (typeof DATA_SOURCES)[number];

export function isDataSource(value: unknown): value is DataSource {
  return value === "calendar" || value === "strava";
}

/** One event from a data source, as its own issue normalizes it. */
export type NormalizedEvent =
  | { source: "calendar"; title: string; start: Date; minutes: number }
  | { source: "strava"; type: string; start: Date; minutes: number };

export type DataRule = {
  source: DataSource;
  /** calendar: text the title contains. strava: the activity type. Case is ignored. */
  match: string;
  minMinutes: number | null;
  trackerId: number;
};

/** A check-in a data source earns: a tracker on a local day, and where it came from. Nothing else. */
export type DataCheckin = { trackerId: number; day: string; source: DataSource };

function fold(text: string): string {
  return text.trim().toLowerCase();
}

/** True when the rule matches the event. A calendar title contains the text; a Strava type equals it. */
export function ruleMatches(rule: DataRule, event: NormalizedEvent): boolean {
  if (rule.source !== event.source) return false;
  const match = fold(rule.match);
  if (match === "") return false;
  if (rule.minMinutes !== null && event.minutes < rule.minMinutes) return false;
  return event.source === "calendar" ? fold(event.title).includes(match) : fold(event.type) === match;
}

/**
 * The check-ins these events earn under these rules: one per tracker per local
 * day, the first matching event's source kept. The day is the event's start in
 * Rob's time zone (`localDate`), so an event just after midnight counts for the new day.
 */
export function checkinsFromEvents(events: readonly NormalizedEvent[], rules: readonly DataRule[]): DataCheckin[] {
  const found = new Map<string, DataCheckin>();
  for (const event of events) {
    if (!Number.isFinite(event.minutes) || event.minutes < 0) throw new RangeError(`Not a length in minutes: ${String(event.minutes)}`);
    const day = localDate(event.start);
    for (const rule of rules) {
      if (!ruleMatches(rule, event)) continue;
      const key = `${String(rule.trackerId)} ${day}`;
      if (!found.has(key)) found.set(key, { trackerId: rule.trackerId, day, source: event.source });
    }
  }
  return [...found.values()];
}
