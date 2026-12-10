import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { getAreaBySlug } from "../../src/db/areas";
import { listAreaSummaries, listBranchesInArea } from "../../src/db/tree";
import { addQuiet, addRun, addStretch, addTidy } from "../tree-fixtures";

async function areaId(slug: string): Promise<number> {
  const area = await getAreaBySlug(env.DB, slug);
  if (area === null) throw new Error(`no area ${slug}`);
  return area.id;
}

// Storage is fresh per test file: the empty checks run before anything is added.
describe("on a new database", () => {
  it("listAreaSummaries gives all twelve areas in order, with no branches and nothing active", async () => {
    const summaries = await listAreaSummaries(env.DB);
    expect(summaries).toHaveLength(12);
    expect(summaries.map((s) => s.area.sort)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(summaries.every((s) => s.branchCount === 0 && s.active.length === 0)).toBe(true);
  });

  it("listBranchesInArea gives an empty list", async () => {
    expect(await listBranchesInArea(env.DB, await areaId("physical-health"))).toEqual([]);
  });
});

describe("with branches", () => {
  it("listAreaSummaries counts branches per area and names active nodes, by branch then position", async () => {
    await addRun();
    await addStretch();
    await addTidy();
    await addQuiet();
    const second = await addRun();
    await env.DB.prepare("UPDATE nodes SET state = 'done' WHERE branch_id = ? AND position = 2").bind(second).run();
    await env.DB.prepare("UPDATE nodes SET state = 'active' WHERE branch_id = ? AND position = 3").bind(second).run();

    const bySlug = new Map((await listAreaSummaries(env.DB)).map((s) => [s.area.slug, s]));
    expect(bySlug.get("physical-health")).toMatchObject({ branchCount: 3, active: ["Run a mile", "Run 3K"] });
    expect(bySlug.get("home")).toMatchObject({ branchCount: 1, active: [] });
    expect(bySlug.get("faith-and-spirituality")).toMatchObject({ branchCount: 1, active: ["Ten quiet minutes"] });
    expect(bySlug.get("work")).toMatchObject({ branchCount: 0, active: [] });
  });

  it("listBranchesInArea gives that area's branches in the order added, each with its levels in order", async () => {
    const branches = await listBranchesInArea(env.DB, await areaId("physical-health"));
    expect(branches.map((b) => b.name)).toEqual(["Run a 5K", "Stretch", "Run a 5K"]);
    const [run, stretch] = branches;
    expect(run).toMatchObject({ goal: "Run a 5K without stopping", reward: "New running shoes", deadline: "2027-03-31" });
    expect(stretch).toMatchObject({ goal: null, reward: null, deadline: null });
    expect(run?.levels.map((l) => [l.position, l.title, l.state, l.xp])).toEqual([
      [1, "Walk 20 minutes", "done", 20],
      [2, "Run a mile", "active", 40],
      [3, "Run 3K", "locked", 80],
      [4, "Run a 5K", "locked", 150],
    ]);
    expect(run?.levels[0]?.target).toMatchObject({ kind: "rolling", count: 3, windowDays: 7, tracker: { label: "Walked 20 minutes" } });
    expect(run?.levels[2]?.target).toMatchObject({ kind: "total", count: 6, tracker: { label: "Ran today" } });
    expect(run?.levels[1]?.target).toBeNull();
    expect(run?.levels[3]?.reward).toBe("New running shoes");
  });

  it("listBranchesInArea gives an empty list for an area with no branches", async () => {
    expect(await listBranchesInArea(env.DB, await areaId("marriage"))).toEqual([]);
  });
});
