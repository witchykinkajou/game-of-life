import { Hono, type Context } from "hono";
import { addCheckin, listCheckinDays, removeCheckin, type CheckinSource } from "../db/checkins";
import { countedByActiveNode, getTracker, getTrackerBySlug, trackerSlug, type Tracker } from "../db/trackers";
import { checkinDay, undoCheckIn, type ShortcutDay } from "../game/checkins";
import { localDate } from "../game/dates";
import { refuse, type AppEnv } from "./refuse";

// Check-ins (game-rules.md invariants 4, 6 and 7). In the app, each button is a
// form posting to /checkins/:id: by id, so a label Rob typed never sits in a
// URL (privacy.md § Access). A Shortcut posts the tracker's code in a JSON
// body to /api/checkins and gets one plain sentence back to show.

export const checkins = new Hono<AppEnv>();

async function trackerFromPath(c: Context<AppEnv>): Promise<Tracker | null> {
  const id = Number(c.req.param("id"));
  return Number.isSafeInteger(id) ? getTracker(c.env.DB, id) : null;
}

checkins.post("/checkins/:id{[0-9]+}", async (c) => {
  const tracker = await trackerFromPath(c);
  if (tracker === null) return c.notFound();
  const now = new Date();
  await addCheckin(c.env.DB, { trackerId: tracker.id, day: localDate(now), source: "app", now });
  return c.redirect("/", 303);
});

checkins.post("/checkins/:id{[0-9]+}/undo", async (c) => {
  const tracker = await trackerFromPath(c);
  if (tracker === null) return c.notFound();
  const today = localDate(new Date());
  const days = (await listCheckinDays(c.env.DB, [tracker.id])).get(tracker.id) ?? [];
  const decision = undoCheckIn(days, today);
  if (!decision.ok) return refuse(c, decision.message);
  await removeCheckin(c.env.DB, { trackerId: tracker.id, day: decision.day });
  return c.redirect("/", 303);
});

const BAD_BODY = 'Send JSON like {"tracker": "walked-20-minutes"}.';
const BAD_DAY = 'Leave out "day" for today, or send "day": "yesterday". No other day can be checked in.';
const BAD_SOURCE = 'Leave out "source", or send "source": "health" or "location".';
const UNKNOWN = "No tracker with that code. A tracker's code is its words in lowercase with hyphens, like walked-20-minutes.";

const SHORTCUT_SOURCES: readonly CheckinSource[] = ["shortcut", "health", "location"];

interface ShortcutCheckin {
  tracker: string;
  day: ShortcutDay;
  source: CheckinSource;
}

function shortcutDay(value: unknown): ShortcutDay | null {
  if (value === undefined || value === "today") return "today";
  return value === "yesterday" ? "yesterday" : null;
}

function shortcutSource(value: unknown): CheckinSource | null {
  if (value === undefined) return "shortcut";
  return SHORTCUT_SOURCES.find((source) => source === value) ?? null;
}

/**
 * A Shortcut's JSON body: `{"tracker": "<text>"}`, with an optional `"day"`
 * (`today` or `yesterday`) and `"source"` (`shortcut`, `health`, `location`).
 * Anything else is the 400 sentence to send back.
 */
async function checkinInBody(c: Context<AppEnv>): Promise<ShortcutCheckin | { refused: string }> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return { refused: BAD_BODY };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body) || !("tracker" in body)) return { refused: BAD_BODY };
  const { tracker } = body;
  if (typeof tracker !== "string" || tracker === "") return { refused: BAD_BODY };
  const day = shortcutDay("day" in body ? body.day : undefined);
  if (day === null) return { refused: BAD_DAY };
  const source = shortcutSource("source" in body ? body.source : undefined);
  if (source === null) return { refused: BAD_SOURCE };
  return { tracker, day, source };
}

checkins.post("/api/checkins", async (c) => {
  const sent = await checkinInBody(c);
  if ("refused" in sent) return c.text(sent.refused, 400);
  // The code as the branch page shows it. Capitals and spaces from a phone keyboard still match.
  const tracker = await getTrackerBySlug(c.env.DB, trackerSlug(sent.tracker));
  if (tracker === null) return c.text(UNKNOWN, 404);
  const now = new Date();
  const day = checkinDay(sent.day, localDate(now));
  const { added } = await addCheckin(c.env.DB, { trackerId: tracker.id, day, source: sent.source, now });
  const counted = await countedByActiveNode(c.env.DB, tracker.id);
  const line = `${tracker.label}: ${added ? "checked in" : "already in"} for ${sent.day}.${counted ? "" : " No active node counts it."}`;
  return c.text(line, added ? 201 : 200);
});
