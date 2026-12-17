import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { addDataCheckins, listCheckinDays } from "../../src/db/checkins";
import { addDataRule, deleteDataRule, listDataRules } from "../../src/db/data-rules";
import { getTrackerBySlug } from "../../src/db/trackers";
import { checkinsFromEvents } from "../../src/game/data";

const now = new Date("2027-01-04T15:00:00Z");

async function tracker(slug: string, label: string): Promise<number> {
  await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?)").bind(slug, label, now.toISOString()).run();
  const found = await getTrackerBySlug(env.DB, slug);
  if (found === null) throw new Error("no tracker");
  return found.id;
}

async function count(sql: string): Promise<unknown> {
  return env.DB.prepare(sql).first("n");
}

describe("data rules", () => {
  it("saves a rule for a tracker that exists, lists it with the tracker's label, and deletes it", async () => {
    const id = await tracker("went-to-the-gym", "Went to the gym");
    expect(await addDataRule(env.DB, { source: "calendar", match: "Gym", minMinutes: 30, trackerId: id }, now)).toEqual({ saved: true });
    const [rule] = await listDataRules(env.DB);
    expect(rule).toEqual({ id: rule?.id, source: "calendar", match: "Gym", minMinutes: 30, trackerId: id, trackerLabel: "Went to the gym" });
    if (rule === undefined) throw new Error("no rule");
    expect(await deleteDataRule(env.DB, rule.id)).toEqual({ deleted: true });
    expect(await deleteDataRule(env.DB, rule.id)).toEqual({ deleted: false });
    expect(await listDataRules(env.DB)).toEqual([]);
  });

  it("refuses a tracker that doesn't exist, and creates none", async () => {
    const trackersBefore = await count("SELECT count(*) AS n FROM trackers");
    expect(await addDataRule(env.DB, { source: "strava", match: "Run", minMinutes: null, trackerId: 99_999 }, now)).toEqual({ saved: false });
    expect(await count("SELECT count(*) AS n FROM data_rules")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM trackers")).toBe(trackersBefore);
  });

  it("the table refuses an unknown source, empty words and a minimum below 1", async () => {
    const id = await tracker("ran", "Ran");
    const insert = (source: string, match: string, min: number | null) =>
      env.DB.prepare("INSERT INTO data_rules (source, match, min_minutes, tracker_id, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(source, match, min, id, now.toISOString())
        .run();
    await expect(insert("health", "Run", null)).rejects.toThrow();
    await expect(insert("strava", "", null)).rejects.toThrow();
    await expect(insert("strava", "Run", 0)).rejects.toThrow();
  });
});

describe("addDataCheckins, the one writer for data check-ins", () => {
  it("writes each check-in with the event's source, and a day already in adds nothing", async () => {
    const id = await tracker("walked", "Walked");
    await env.DB.prepare("INSERT INTO checkins (tracker_id, day, source, created_at) VALUES (?, '2027-01-04', 'app', ?)")
      .bind(id, now.toISOString())
      .run();
    const added = await addDataCheckins(
      env.DB,
      [
        { trackerId: id, day: "2027-01-04", source: "strava" },
        { trackerId: id, day: "2027-01-05", source: "strava" },
      ],
      now,
    );
    expect(added).toEqual({ added: 1 });
    expect((await listCheckinDays(env.DB, [id])).get(id)).toEqual(["2027-01-04", "2027-01-05"]);
    const { results } = await env.DB.prepare("SELECT day, source FROM checkins WHERE tracker_id = ? ORDER BY day").bind(id).all();
    expect(results).toEqual([
      { day: "2027-01-04", source: "app" },
      { day: "2027-01-05", source: "strava" },
    ]);
    expect(await addDataCheckins(env.DB, [], now)).toEqual({ added: 0 });
  });

  it("a fake Gym event becomes a check-in through a saved rule", async () => {
    const id = await tracker("gym-session", "Gym session");
    await addDataRule(env.DB, { source: "calendar", match: "gym", minMinutes: null, trackerId: id }, now);
    const pairs = checkinsFromEvents([{ source: "calendar", title: "Gym", start: new Date("2027-01-06T17:00:00Z"), minutes: 45 }], await listDataRules(env.DB));
    expect(await addDataCheckins(env.DB, pairs, now)).toEqual({ added: 1 });
    expect((await listCheckinDays(env.DB, [id])).get(id)).toEqual(["2027-01-06"]);
  });

  it("data never earns XP by itself: data check-ins write no XP event and move no node", async () => {
    const id = await tracker("stretched", "Stretched");
    const area = await env.DB.prepare("SELECT id FROM areas WHERE slug = 'physical-health'").first("id");
    await env.DB.prepare("INSERT INTO branches (area_id, name, created_at) VALUES (?, 'Stretch', ?)").bind(area, now.toISOString()).run();
    await env.DB.prepare(
      `INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, xp, state)
       VALUES ((SELECT max(id) FROM branches), 1, 'Stretch twice', 'Stretched twice', 'total', ?, 1, 20, 'active')`,
    )
      .bind(id)
      .run();
    const xpBefore = await count("SELECT count(*) AS n FROM xp_events");
    await addDataCheckins(env.DB, [{ trackerId: id, day: "2027-01-04", source: "calendar" }, { trackerId: id, day: "2027-01-05", source: "calendar" }], now);
    expect(await count("SELECT count(*) AS n FROM xp_events")).toBe(xpBefore);
    expect(await count("SELECT state AS n FROM nodes WHERE title = 'Stretch twice'")).toBe("active");
  });
});
