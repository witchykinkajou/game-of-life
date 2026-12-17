import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { addCheckin, listCheckinDays, removeCheckin } from "../../src/db/checkins";
import { getTrackerBySlug } from "../../src/db/trackers";

const now = new Date("2027-01-04T15:00:00Z");

async function tracker(slug: string, label: string): Promise<number> {
  await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?)").bind(slug, label, now.toISOString()).run();
  const found = await getTrackerBySlug(env.DB, slug);
  if (found === null) throw new Error("no tracker");
  return found.id;
}

describe("getTrackerBySlug", () => {
  it("finds a tracker by its slug, and nothing for an unknown one", async () => {
    const id = await tracker("read-a-book", "Read a book");
    expect(await getTrackerBySlug(env.DB, "read-a-book")).toEqual({ id, slug: "read-a-book", label: "Read a book" });
    expect(await getTrackerBySlug(env.DB, "Read a book")).toBeNull();
    expect(await getTrackerBySlug(env.DB, "nothing")).toBeNull();
  });
});

describe("addCheckin and removeCheckin", () => {
  it("one check-in per tracker per day: a second add the same day adds nothing", async () => {
    const id = await tracker("walked", "Walked");
    expect(await addCheckin(env.DB, { trackerId: id, day: "2027-01-04", source: "app", now })).toEqual({ added: true });
    expect(await addCheckin(env.DB, { trackerId: id, day: "2027-01-04", source: "shortcut", now })).toEqual({ added: false });
    expect(await addCheckin(env.DB, { trackerId: id, day: "2027-01-05", source: "shortcut", now })).toEqual({ added: true });
    expect((await listCheckinDays(env.DB, [id])).get(id)).toEqual(["2027-01-04", "2027-01-05"]);
  });

  it("removes only the day it's given", async () => {
    const id = await tracker("prayed", "Prayed");
    await addCheckin(env.DB, { trackerId: id, day: "2027-01-03", source: "app", now });
    await addCheckin(env.DB, { trackerId: id, day: "2027-01-04", source: "app", now });
    expect(await removeCheckin(env.DB, { trackerId: id, day: "2027-01-04" })).toEqual({ removed: true });
    expect(await removeCheckin(env.DB, { trackerId: id, day: "2027-01-04" })).toEqual({ removed: false });
    expect((await listCheckinDays(env.DB, [id])).get(id)).toEqual(["2027-01-03"]);
  });
});
