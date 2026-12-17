import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackerSlug } from "../../src/db/trackers";
import { addDays } from "../../src/game/dates";
import app from "../../src/index";
import {
  addBranch,
  bannedEverywhere,
  card,
  checkIn,
  clearPlay,
  expectUnscored,
  get,
  hasSection,
  move,
  number,
  post,
  section,
  stateOf,
  textOf,
  today,
  xpTotal,
} from "../helpers/play";
import { shortcutAuth } from "../helpers/request";

beforeEach(clearPlay);

afterEach(() => {
  vi.useRealTimers();
});

const NOT_COUNTED = "No active node counts it.";
const UNKNOWN = "No tracker with that code. A tracker's code is its words in lowercase with hyphens, like walked-20-minutes.";
const BAD_BODY = 'Send JSON like {"tracker": "walked-20-minutes"}.';

function expectRedirect(res: Response, to: string): void {
  expect(res.status).toBe(303);
  expect(res.headers.get("location")).toBe(to);
}

/** Starts a one-level branch whose level counts `tracker`, 3 of the last 7 days. */
async function startCounting(area: string, title: string, tracker: string): Promise<number> {
  const [id] = await addBranch(area, title, [{ title, target: { trackerLabel: tracker, kind: "rolling", count: 3, windowDays: 7 } }]);
  if (id === undefined) throw new Error("no level");
  expectRedirect(await move("start", id), "/");
  return id;
}

async function rows(tracker: string): Promise<{ day: string; source: string }[]> {
  const { results } = await env.DB.prepare(
    "SELECT day, source FROM checkins WHERE tracker_id = (SELECT id FROM trackers WHERE slug = ?) ORDER BY day",
  )
    .bind(trackerSlug(tracker))
    .all();
  return results.map((row) => {
    const { day, source } = row;
    if (typeof day !== "string" || typeof source !== "string") throw new Error("bad checkin row");
    return { day, source };
  });
}

/** The in-app check-in path: by the tracker's id, never its label (privacy.md § Access). */
async function checkInPath(tracker: string): Promise<string> {
  const id = await number("SELECT id AS n FROM trackers WHERE slug = ?", trackerSlug(tracker));
  return `/checkins/${String(id)}`;
}

async function tapIn(tracker: string): Promise<Response> {
  return post(await checkInPath(tracker));
}

async function tapUndo(tracker: string): Promise<Response> {
  return post(`${await checkInPath(tracker)}/undo`);
}

async function api(body: string, contentType = "application/json"): Promise<{ status: number; text: string; type: string | null }> {
  const res = await app.request("/api/checkins", { method: "POST", headers: { "content-type": contentType, authorization: shortcutAuth() }, body }, env);
  return { status: res.status, text: await res.text(), type: res.headers.get("content-type") };
}

function shortcut(tracker: string): Promise<{ status: number; text: string; type: string | null }> {
  return api(JSON.stringify({ tracker: trackerSlug(tracker) }));
}

describe("GET /: today's check-ins", () => {
  it("shows one button for each tracker an active node counts, and none for a node with no target", async () => {
    await startCounting("physical-health", "Walk at lunch", "Walked at lunch");
    await startCounting("faith-and-spirituality", "Pray at breakfast", "Prayed at breakfast");
    const [plain] = await addBranch("home", "Fix the fence", [{ title: "Fix the fence" }]);
    if (plain === undefined) throw new Error("no level");
    await move("start", plain);

    const today = section((await get("/")).html, "Today");
    expect(today).toContain(`action="${await checkInPath("Walked at lunch")}"`);
    expect(today).toContain(`action="${await checkInPath("Prayed at breakfast")}"`);
    expect(textOf(today)).not.toContain("Fix the fence");
    expect(today.match(/<form /g)).toHaveLength(2);
  });

  it("shows a tracker two active nodes count only once", async () => {
    await startCounting("physical-health", "Stretch in the morning", "Stretched");
    await startCounting("mental-and-emotional-health", "Stretch at night", "Stretched");
    const today = section((await get("/")).html, "Today");
    expect(today.match(new RegExp(`action="${await checkInPath("Stretched")}"`, "g"))).toHaveLength(1);
  });

  it("has no buttons for trackers that only available or shelved nodes count", async () => {
    await addBranch("physical-health", "Swim laps", [{ title: "Swim laps", target: { trackerLabel: "Swam", kind: "total", count: 5 } }]);
    const shelved = await startCounting("physical-health", "Cycle to work", "Cycled");
    expectRedirect(await move("shelve", shelved), "/");
    await startCounting("physical-health", "Row at the gym", "Rowed");

    const today = section((await get("/")).html, "Today");
    expect(today).toContain(`action="${await checkInPath("Rowed")}"`);
    expect(today).not.toContain(`action="${await checkInPath("Swam")}"`);
    expect(today).not.toContain(`action="${await checkInPath("Cycled")}"`);
    expect(today.match(/<form /g)).toHaveLength(1);
  });

  it("has no Today section when nothing is active", async () => {
    expect(hasSection((await get("/")).html, "Today")).toBe(false);
  });

  it("puts the check-ins under the level header, before the active nodes and what can be started", async () => {
    await startCounting("physical-health", "Lift at the gym", "Lifted");
    await addBranch("home", "Paint the shed", [{ title: "Paint the shed" }]);
    const { html } = await get("/");
    const header = html.indexOf("</header>");
    const today = html.indexOf(">Today</h2>");
    const active = html.indexOf(">Active</h2>");
    const available = html.indexOf(">Available</h2>");
    expect(header).toBeGreaterThan(-1);
    expect(today).toBeGreaterThan(header);
    expect(active).toBeGreaterThan(today);
    expect(available).toBeGreaterThan(active);
  });

  it("puts a refusal's message above the check-ins", async () => {
    await startCounting("physical-health", "Hop on one leg", "Hopped");
    const refused = await tapUndo("Hopped");
    expect(refused.status).toBe(409);
    const html = await refused.text();
    expect(html.indexOf('role="status"')).toBeGreaterThan(-1);
    expect(html.indexOf(">Today</h2>")).toBeGreaterThan(html.indexOf('role="status"'));
  });

  it("effort areas are never scored: Today's check-ins in an effort area show nothing that scores", async () => {
    await startCounting("faith-and-spirituality", "Read a psalm", "Read a psalm");
    expectRedirect(await tapIn("Read a psalm"), "/");
    const today = section((await get("/")).html, "Today");
    expect(textOf(today)).toContain("Read a psalm · In");
    expectUnscored(today);
    for (const word of bannedEverywhere) expect(textOf(today).toLowerCase()).not.toContain(word);
  });

  it("anything manual takes under 5 seconds: Today's check-ins are buttons with no fields", async () => {
    await startCounting("physical-health", "Plank each morning", "Planked");
    let today = section((await get("/")).html, "Today");
    expect(today).not.toMatch(/<input|<select|<textarea/);
    expect(today).toContain("<button");
    await tapIn("Planked");
    today = section((await get("/")).html, "Today");
    expect(today).not.toMatch(/<input|<select|<textarea/);
  });
});

describe("POST /checkins/:id", () => {
  it("records today's check-in from the app and goes home, where the button shows it's in and progress moves", async () => {
    await startCounting("physical-health", "Walk the dog", "Walked the dog");
    let html = (await get("/")).html;
    expect(textOf(card(html, "Walk the dog"))).toContain("Walked the dog: 0 of the last 7 days");
    expect(section(html, "Today")).not.toContain("Undo");

    expectRedirect(await tapIn("Walked the dog"), "/");
    expect(await rows("Walked the dog")).toEqual([{ day: today(), source: "app" }]);

    html = (await get("/")).html;
    expect(textOf(card(html, "Walk the dog"))).toContain("Walked the dog: 1 of the last 7 days");
    const todaySection = section(html, "Today");
    expect(textOf(todaySection)).toContain("Walked the dog · In");
    expect(todaySection).toContain(`action="${await checkInPath("Walked the dog")}/undo"`);
    expect(todaySection).toContain('aria-label="Undo: Walked the dog"');
  });

  it("one check-in per tracker per day: a second tap the same day adds nothing, and the button still shows it's in", async () => {
    await startCounting("physical-health", "Walk to the shop", "Walked to the shop");
    expectRedirect(await tapIn("Walked to the shop"), "/");
    expectRedirect(await tapIn("Walked to the shop"), "/");
    expect(await rows("Walked to the shop")).toHaveLength(1);
    const html = (await get("/")).html;
    expect(textOf(section(html, "Today"))).toContain("Walked to the shop · In");
    expect(textOf(card(html, "Walk to the shop"))).toContain("1 of the last 7 days");
  });

  it.each(["/checkins/999999", "/checkins/abc", "/checkins/1.5", "/checkins/12345678901234567890"])(
    "404s for %s, and creates no tracker",
    async (path) => {
      const before = await number("SELECT count(*) AS n FROM trackers");
      expect((await post(path)).status).toBe(404);
      expect((await post(`${path}/undo`)).status).toBe(404);
      expect(await number("SELECT count(*) AS n FROM trackers")).toBe(before);
    },
  );

  it("data never earns XP by itself: a check-in or its undo writes no XP event", async () => {
    await startCounting("physical-health", "Jog round the park", "Jogged");
    const before = await xpTotal();
    const events = await number("SELECT count(*) AS n FROM xp_events");
    await tapIn("Jogged");
    await tapUndo("Jogged");
    await tapIn("Jogged");
    expect(await xpTotal()).toBe(before);
    expect(await number("SELECT count(*) AS n FROM xp_events")).toBe(events);
  });
});

describe("POST /checkins/:id/undo", () => {
  it("one check-in per tracker per day: undo removes today's check-in only, and the button goes back", async () => {
    await startCounting("physical-health", "Climb the stairs", "Climbed the stairs");
    await checkIn("Climbed the stairs", addDays(today(), -1));
    await tapIn("Climbed the stairs");
    expect(await rows("Climbed the stairs")).toHaveLength(2);

    expectRedirect(await tapUndo("Climbed the stairs"), "/");
    expect(await rows("Climbed the stairs")).toEqual([{ day: addDays(today(), -1), source: "test" }]);

    const todaySection = section((await get("/")).html, "Today");
    expect(textOf(todaySection)).not.toContain(" · In");
    expect(todaySection).not.toContain("Undo");
  });

  it("one check-in per tracker per day: undo refuses when only an older day is in, and leaves it", async () => {
    await startCounting("physical-health", "Skip rope", "Skipped rope");
    await checkIn("Skipped rope", addDays(today(), -1));
    const res = await tapUndo("Skipped rope");
    expect(res.status).toBe(409);
    const html = await res.text();
    expect(html).toContain("Nothing to undo today.");
    expect(html).toContain('role="status"');
    expect(await rows("Skipped rope")).toEqual([{ day: addDays(today(), -1), source: "test" }]);
  });
});

describe("Undo after a finish", () => {
  it("XP never goes down: undoing today's check-in after its node is finished keeps the node done and its XP", async () => {
    const [id] = await addBranch("physical-health", "Run once", [
      { title: "Run a lap", target: { trackerLabel: "Ran a lap", kind: "rolling", count: 1, windowDays: 7 }, xp: 40 },
    ]);
    if (id === undefined) throw new Error("no level");
    expectRedirect(await move("start", id), "/");
    expectRedirect(await tapIn("Ran a lap"), "/");
    expectRedirect(await move("finish", id), `/?finished=${String(id)}`);
    const total = await xpTotal();
    const events = await number("SELECT count(*) AS n FROM xp_events");
    expect(total).toBeGreaterThanOrEqual(40);

    expectRedirect(await tapUndo("Ran a lap"), "/");
    expect(await rows("Ran a lap")).toEqual([]);
    expect(await stateOf(id)).toBe("done");
    expect(await xpTotal()).toBe(total);
    expect(await number("SELECT count(*) AS n FROM xp_events")).toBe(events);
  });
});

describe("POST /api/checkins", () => {
  it("201 for a new check-in, from the Shortcut, with a plain message", async () => {
    await startCounting("physical-health", "Walk after dinner", "Walked after dinner");
    const res = await shortcut("Walked after dinner");
    expect(res.status).toBe(201);
    expect(res.type).toContain("text/plain");
    expect(res.text).toBe("Walked after dinner: checked in for today.");
    expect(await rows("Walked after dinner")).toEqual([{ day: today(), source: "shortcut" }]);
  });

  it("one check-in per tracker per day: 200 and no new row when it's already in today", async () => {
    await startCounting("physical-health", "Walk before work", "Walked before work");
    await tapIn("Walked before work");
    const res = await shortcut("Walked before work");
    expect(res.status).toBe(200);
    expect(res.text).toBe("Walked before work: already in for today.");
    expect(await rows("Walked before work")).toHaveLength(1);
  });

  it("records a check-in for a tracker no active node counts, says so, and shows no button for it", async () => {
    const shelved = await startCounting("physical-health", "Hike on Saturdays", "Hiked");
    expectRedirect(await move("shelve", shelved), "/");
    await startCounting("physical-health", "Bike on Sundays", "Biked");

    let res = await shortcut("Hiked");
    expect(res.status).toBe(201);
    expect(res.text).toBe(`Hiked: checked in for today. ${NOT_COUNTED}`);
    expect(await rows("Hiked")).toEqual([{ day: today(), source: "shortcut" }]);
    res = await shortcut("Hiked");
    expect(res.status).toBe(200);
    expect(res.text).toBe(`Hiked: already in for today. ${NOT_COUNTED}`);

    const todaySection = section((await get("/")).html, "Today");
    expect(todaySection).toContain(`action="${await checkInPath("Biked")}"`);
    expect(todaySection).not.toContain(`action="${await checkInPath("Hiked")}"`);
  });

  it("counts a check-in just after midnight in Detroit as the new day", async () => {
    await startCounting("physical-health", "Walk at night", "Walked at night");
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:59 on January 4 in Detroit (EST, UTC-5).
    vi.setSystemTime(new Date("2027-01-05T04:59:00Z"));
    expect((await shortcut("Walked at night")).status).toBe(201);
    expect((await shortcut("Walked at night")).status).toBe(200);
    // 00:01 on January 5 in Detroit.
    vi.setSystemTime(new Date("2027-01-05T05:01:00Z"));
    expect((await shortcut("Walked at night")).status).toBe(201);
    expect((await rows("Walked at night")).map((row) => row.day)).toEqual(["2027-01-04", "2027-01-05"]);
  });

  it("matches the code with capitals or spaces, as a phone keyboard may type it", async () => {
    await startCounting("physical-health", "Walk in the rain", "Walked in the rain");
    const res = await api(JSON.stringify({ tracker: "Walked in the rain" }));
    expect(res.status).toBe(201);
    expect(res.text).toBe("Walked in the rain: checked in for today.");
  });

  it("404 with a plain message for an unknown tracker, and never creates one", async () => {
    const before = await number("SELECT count(*) AS n FROM trackers");
    const res = await api(JSON.stringify({ tracker: "no-such-tracker" }));
    expect(res.status).toBe(404);
    expect(res.type).toContain("text/plain");
    expect(res.text).toBe(UNKNOWN);
    expect(await number("SELECT count(*) AS n FROM trackers")).toBe(before);
  });

  it.each([
    ["not JSON", "tracker=walked"],
    ["empty", ""],
    ["a list", JSON.stringify(["walked"])],
    ["no tracker", JSON.stringify({ name: "walked" })],
    ["a number", JSON.stringify({ tracker: 7 })],
    ["an empty name", JSON.stringify({ tracker: "" })],
    ["null", "null"],
  ])("400 with a plain message for a bad body: %s", async (_name, body) => {
    const res = await api(body);
    expect(res.status).toBe(400);
    expect(res.type).toContain("text/plain");
    expect(res.text).toBe(BAD_BODY);
  });

  it("data never earns XP by itself: the Shortcut endpoint writes no XP event", async () => {
    await startCounting("physical-health", "Walk on the beach", "Walked on the beach");
    const events = await number("SELECT count(*) AS n FROM xp_events");
    await shortcut("Walked on the beach");
    await shortcut("Walked on the beach");
    expect(await number("SELECT count(*) AS n FROM xp_events")).toBe(events);
  });
});

describe("GET /branches/:id", () => {
  it("shows each target's Shortcut code, so the player can type it into a Shortcut", async () => {
    const [id] = await addBranch("physical-health", "Lift weights", [
      { title: "Lift twice a week", target: { trackerLabel: "Lifted weights", kind: "rolling", count: 2, windowDays: 7 } },
    ]);
    if (id === undefined) throw new Error("no level");
    const branchId = await number("SELECT branch_id AS n FROM nodes WHERE id = ?", id);
    const { html } = await get(`/branches/${String(branchId)}`);
    expect(textOf(html)).toContain("Shortcut code: lifted-weights");
  });
});
