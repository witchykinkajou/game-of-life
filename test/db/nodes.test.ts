import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { saveFinish, saveShelve, saveStart } from "../../src/db/nodes";
import { activeCount, addBranch, number, stateOf, xpEventsFor } from "../helpers/play";

// The writes run only if the node is still where src/game/ saw it. Two taps
// that race (a double tap, two open tabs) can't save twice or break a rule.

const today = "2027-01-04";
const now = new Date("2027-01-04T15:00:00Z");

async function levels(title: string, areaSlug = "work"): Promise<[number, number]> {
  const [id, next] = await addBranch(areaSlug, `Branch for ${title}`, [{ title, xp: 40 }, { title: `${title}, next` }]);
  if (id === undefined || next === undefined) throw new Error("no levels");
  return [id, next];
}

async function level(title: string, areaSlug = "work"): Promise<number> {
  return (await levels(title, areaSlug))[0];
}

async function openSpans(nodeId: number): Promise<number> {
  return number("SELECT count(*) AS n FROM active_spans WHERE node_id = ? AND to_day IS NULL", nodeId);
}

describe("saveStart", () => {
  it("starts a node and opens its span", async () => {
    const id = await level("Start me");
    expect(await saveStart(env.DB, { nodeId: id, from: "available", activeCount: await activeCount(), today })).toEqual({ saved: true });
    expect(await stateOf(id)).toBe("active");
    expect(await openSpans(id)).toBe(1);
  });

  it("at most 3 active nodes: a start decided on a stale count changes nothing", async () => {
    const id = await level("Stale count");
    const stale = (await activeCount()) - 1;
    expect(await saveStart(env.DB, { nodeId: id, from: "available", activeCount: stale, today })).toEqual({ saved: false });
    expect(await stateOf(id)).toBe("available");
    expect(await openSpans(id)).toBe(0);
  });

  it("at most 3 active nodes: a second start of the same node changes nothing and doesn't throw", async () => {
    const id = await level("Double start");
    const count = await activeCount();
    expect(await saveStart(env.DB, { nodeId: id, from: "available", activeCount: count, today })).toEqual({ saved: true });
    expect(await saveStart(env.DB, { nodeId: id, from: "available", activeCount: count, today })).toEqual({ saved: false });
    expect(await openSpans(id)).toBe(1);
    expect(await activeCount()).toBe(count + 1);
  });
});

describe("saveShelve", () => {
  it("shelves an active node and closes its span", async () => {
    const id = await level("Shelve me");
    await saveStart(env.DB, { nodeId: id, from: "available", activeCount: await activeCount(), today });
    expect(await saveShelve(env.DB, { nodeId: id, today })).toEqual({ saved: true });
    expect(await stateOf(id)).toBe("shelved");
    expect(await openSpans(id)).toBe(0);
  });

  it("changes nothing for a node that isn't active", async () => {
    const id = await level("Not active");
    expect(await saveShelve(env.DB, { nodeId: id, today })).toEqual({ saved: false });
    expect(await stateOf(id)).toBe("available");
  });
});

describe("saveFinish", () => {
  it("XP never goes down: a finish saved twice writes one XP event and doesn't throw", async () => {
    const [id, next] = await levels("Finish twice");
    await saveStart(env.DB, { nodeId: id, from: "available", activeCount: await activeCount(), today });
    const finish = { nodeId: id, today, now, xp: { nodeId: id, amount: 40, reason: "node-finished" as const }, unlocks: next };
    expect(await saveFinish(env.DB, finish)).toEqual({ saved: true });
    expect(await saveFinish(env.DB, finish)).toEqual({ saved: false });
    expect(await xpEventsFor(id)).toBe(1);
    expect(await stateOf(id)).toBe("done");
    expect(await stateOf(next)).toBe("available");
    expect(await openSpans(id)).toBe(0);
  });

  it("writes nothing for a node that isn't active: no XP, no unlock", async () => {
    const [id, next] = await levels("Never started");
    const finish = { nodeId: id, today, now, xp: { nodeId: id, amount: 40, reason: "node-finished" as const }, unlocks: next };
    expect(await saveFinish(env.DB, finish)).toEqual({ saved: false });
    expect(await xpEventsFor(id)).toBe(0);
    expect(await stateOf(id)).toBe("available");
    expect(await stateOf(next)).toBe("locked");
  });

  it("effort areas are never scored: a finish with no XP award writes no XP event", async () => {
    const id = await level("Effort finish", "marriage");
    await saveStart(env.DB, { nodeId: id, from: "available", activeCount: await activeCount(), today });
    expect(await saveFinish(env.DB, { nodeId: id, today, now, xp: null, unlocks: null })).toEqual({ saved: true });
    expect(await xpEventsFor(id)).toBe(0);
    expect(await stateOf(id)).toBe("done");
  });
});
