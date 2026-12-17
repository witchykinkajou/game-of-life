import { Hono, type Context } from "hono";
import { addCheckin, listCheckinDays, removeCheckin } from "../db/checkins";
import { countedByActiveNode, getTracker, getTrackerBySlug, trackerSlug, type Tracker } from "../db/trackers";
import { undoCheckIn } from "../game/checkins";
import { localDate } from "../game/dates";
import { refuse, type AppEnv } from "./refuse";

// Check-ins (game-rules.md invariants 4, 6 and 7). In the app, each button is a
// form posting to /checkins/:id: by id, so a label the player typed never sits in a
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
const UNKNOWN = "No tracker with that code. A tracker's code is its words in lowercase with hyphens, like walked-20-minutes.";

/** The tracker named in a Shortcut's JSON body, or null if the body isn't `{"tracker": "<text>"}`. */
async function trackerInBody(c: Context<AppEnv>): Promise<string | null> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body) || !("tracker" in body)) return null;
  const { tracker } = body;
  return typeof tracker === "string" && tracker !== "" ? tracker : null;
}

checkins.post("/api/checkins", async (c) => {
  const named = await trackerInBody(c);
  if (named === null) return c.text(BAD_BODY, 400);
  // The code as the branch page shows it. Capitals and spaces from a phone keyboard still match.
  const tracker = await getTrackerBySlug(c.env.DB, trackerSlug(named));
  if (tracker === null) return c.text(UNKNOWN, 404);
  const now = new Date();
  const { added } = await addCheckin(c.env.DB, { trackerId: tracker.id, day: localDate(now), source: "shortcut", now });
  const counted = await countedByActiveNode(c.env.DB, tracker.id);
  const line = `${tracker.label}: ${added ? "checked in" : "already in"} for today.${counted ? "" : " No active node counts it."}`;
  return c.text(line, added ? 201 : 200);
});
