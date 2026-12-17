import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { addBranch } from "../helpers/play";

// Migration 0003: check-ins, XP events and active spans keep themselves well formed.

const created = "2027-01-04T15:00:00Z";

async function tracker(label: string): Promise<number> {
  const slug = label.toLowerCase().replaceAll(" ", "-");
  await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?)").bind(slug, label, created).run();
  const id = await env.DB.prepare("SELECT id FROM trackers WHERE slug = ?").bind(slug).first("id");
  if (typeof id !== "number") throw new Error("no tracker");
  return id;
}

async function node(): Promise<number> {
  const [id] = await addBranch("work", `Branch ${String(Math.random())}`, [{ title: "Inbox to zero once" }]);
  if (id === undefined) throw new Error("no node");
  return id;
}

describe("checkins", () => {
  it("one check-in per tracker per day: a second row for the same tracker and day is refused", async () => {
    const id = await tracker("Read a book");
    const insert = "INSERT INTO checkins (tracker_id, day, source, created_at) VALUES (?, ?, 'app', ?)";
    await env.DB.prepare(insert).bind(id, "2027-01-04", created).run();
    await expect(env.DB.prepare(insert).bind(id, "2027-01-04", created).run()).rejects.toThrow(/UNIQUE/);
    await env.DB.prepare(insert).bind(id, "2027-01-05", created).run();
  });

  it("refuses a day that isn't YYYY-MM-DD, an unknown tracker, and an empty source", async () => {
    const id = await tracker("Walked 20 minutes");
    const insert = "INSERT INTO checkins (tracker_id, day, source, created_at) VALUES (?, ?, ?, ?)";
    await expect(env.DB.prepare(insert).bind(id, "2027-1-4", "app", created).run()).rejects.toThrow(/CHECK/);
    await expect(env.DB.prepare(insert).bind(id, "2027-01-04T10:00:00Z", "app", created).run()).rejects.toThrow(/CHECK/);
    await expect(env.DB.prepare(insert).bind(999_999, "2027-01-04", "app", created).run()).rejects.toThrow(/FOREIGN KEY/);
    await expect(env.DB.prepare(insert).bind(id, "2027-01-04", "", created).run()).rejects.toThrow(/CHECK/);
  });
});

describe("XP never goes down: xp_events is append-only and every amount is above 0", () => {
  it("refuses an amount of 0 or less", async () => {
    const id = await node();
    const insert = "INSERT INTO xp_events (node_id, amount, reason, created_at) VALUES (?, ?, 'node-finished', ?)";
    await expect(env.DB.prepare(insert).bind(id, 0, created).run()).rejects.toThrow(/CHECK/);
    await expect(env.DB.prepare(insert).bind(id, -20, created).run()).rejects.toThrow(/CHECK/);
  });

  it("refuses to change or delete an event once written", async () => {
    const id = await node();
    await env.DB.prepare("INSERT INTO xp_events (node_id, amount, reason, created_at) VALUES (?, 20, 'node-finished', ?)").bind(id, created).run();
    await expect(env.DB.prepare("UPDATE xp_events SET amount = 1 WHERE node_id = ?").bind(id).run()).rejects.toThrow(/append-only/);
    await expect(env.DB.prepare("DELETE FROM xp_events WHERE node_id = ?").bind(id).run()).rejects.toThrow(/append-only/);
    const amount = await env.DB.prepare("SELECT amount FROM xp_events WHERE node_id = ?").bind(id).first("amount");
    expect(amount).toBe(20);
  });

  it("gives a node its finishing XP once", async () => {
    const id = await node();
    const insert = "INSERT INTO xp_events (node_id, amount, reason, created_at) VALUES (?, 20, 'node-finished', ?)";
    await env.DB.prepare(insert).bind(id, created).run();
    await expect(env.DB.prepare(insert).bind(id, created).run()).rejects.toThrow(/UNIQUE/);
  });
});

describe("active_spans", () => {
  it("holds one open span per node, and an end no earlier than its start", async () => {
    const id = await node();
    const insert = "INSERT INTO active_spans (node_id, from_day, to_day) VALUES (?, ?, ?)";
    await env.DB.prepare(insert).bind(id, "2027-01-04", "2027-01-06").run();
    await env.DB.prepare(insert).bind(id, "2027-01-08", null).run();
    await expect(env.DB.prepare(insert).bind(id, "2027-01-09", null).run()).rejects.toThrow(/UNIQUE/);
    await expect(env.DB.prepare(insert).bind(id, "2027-01-10", "2027-01-09").run()).rejects.toThrow(/CHECK/);
    await expect(env.DB.prepare(insert).bind(id, "Jan 10", null).run()).rejects.toThrow(/CHECK/);
  });
});
