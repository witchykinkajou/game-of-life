import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { getAreaBySlug } from "../../src/db/areas";
import { createBranch, getBranch, type NewBranch } from "../../src/db/branches";

const now = new Date("2027-01-04T15:00:00Z");

async function areaId(slug: string): Promise<number> {
  const area = await getAreaBySlug(env.DB, slug);
  if (area === null) throw new Error(`no area ${slug}`);
  return area.id;
}

async function runBranch(): Promise<NewBranch> {
  return {
    areaId: await areaId("physical-health"),
    name: "Run a 5K",
    goal: "Run a 5K without stopping",
    reward: "New running shoes",
    deadline: "2027-03-31",
    levels: [
      {
        title: "Walk 20 minutes",
        finishLine: "Walked 20 minutes, 3 of the last 7 days",
        target: { trackerLabel: "Walked 20 minutes", kind: "rolling", count: 3, windowDays: 7 },
        xp: 20,
        reward: null,
        state: "available",
      },
      {
        title: "Run a mile",
        finishLine: "Ran a mile without stopping",
        target: null,
        xp: 40,
        reward: null,
        state: "locked",
      },
      {
        title: "Run a 5K",
        finishLine: "Ran 5K without stopping",
        target: { trackerLabel: "Ran today", kind: "total", count: 10 },
        xp: 150,
        reward: "New running shoes",
        state: "locked",
      },
    ],
  };
}

describe("getAreaBySlug", () => {
  it("finds an area by its slug", async () => {
    expect(await getAreaBySlug(env.DB, "physical-health")).toMatchObject({ name: "Physical health", mode: "full" });
  });

  it("returns null for an unknown slug", async () => {
    expect(await getAreaBySlug(env.DB, "nowhere")).toBeNull();
  });
});

describe("createBranch and getBranch", () => {
  it("saves a branch and reads it back with its area and levels in order", async () => {
    const id = await createBranch(env.DB, await runBranch(), now);
    const branch = await getBranch(env.DB, id);
    expect(branch).toMatchObject({
      id,
      name: "Run a 5K",
      goal: "Run a 5K without stopping",
      reward: "New running shoes",
      deadline: "2027-03-31",
      area: { slug: "physical-health", mode: "full" },
    });
    expect(branch?.levels.map((l) => [l.position, l.title, l.state, l.xp])).toEqual([
      [1, "Walk 20 minutes", "available", 20],
      [2, "Run a mile", "locked", 40],
      [3, "Run a 5K", "locked", 150],
    ]);
    expect(branch?.levels[0]?.target).toMatchObject({
      kind: "rolling",
      count: 3,
      windowDays: 7,
      tracker: { slug: "walked-20-minutes", label: "Walked 20 minutes" },
    });
    expect(branch?.levels[1]?.target).toBeNull();
    expect(branch?.levels[2]?.target).toMatchObject({ kind: "total", count: 10, tracker: { slug: "ran-today" } });
  });

  it("reuses a tracker that already exists, matched by slug", async () => {
    const before = await env.DB.prepare("SELECT count(*) AS n FROM trackers").first("n");
    const branch = await runBranch();
    const first = branch.levels[0];
    if (first === undefined) throw new Error("no first level");
    branch.levels = [{ ...first, target: { trackerLabel: "walked 20 MINUTES", kind: "total", count: 5 } }];
    const id = await createBranch(env.DB, branch, now);
    const after = await env.DB.prepare("SELECT count(*) AS n FROM trackers").first("n");
    expect(after).toBe(before);
    expect((await getBranch(env.DB, id))?.levels[0]?.target?.tracker.label).toBe("Walked 20 minutes");
  });

  it("returns null for a branch that doesn't exist", async () => {
    expect(await getBranch(env.DB, 999_999)).toBeNull();
  });
});

describe("the nodes table refuses", () => {
  async function insertNode(columns: Record<string, string | number | null>): Promise<unknown> {
    const branchId = await createBranch(env.DB, await runBranch(), now);
    const row: Record<string, string | number | null> = {
      branch_id: branchId,
      position: 9,
      title: "Test level",
      finish_line: "Done",
      state: "locked",
      ...columns,
    };
    const names = Object.keys(row);
    return env.DB.prepare(`INSERT INTO nodes (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`)
      .bind(...Object.values(row))
      .run();
  }

  it("XP of 0 or less (invariant 2)", async () => {
    await expect(insertNode({ xp: 0 })).rejects.toThrow(/CHECK constraint failed/);
    await expect(insertNode({ xp: -10 })).rejects.toThrow(/CHECK constraint failed/);
  });

  it("a state outside the five", async () => {
    await expect(insertNode({ state: "paused" })).rejects.toThrow(/CHECK constraint failed/);
  });

  it("a target with no tracker", async () => {
    await expect(insertNode({ target_kind: "rolling", target_count: 3, target_window_days: 7 })).rejects.toThrow(
      /CHECK constraint failed/,
    );
  });

  it("a rolling window shorter than its count", async () => {
    const tracker = await env.DB.prepare("SELECT id FROM trackers LIMIT 1").first("id");
    await expect(
      insertNode({ target_kind: "rolling", target_tracker_id: Number(tracker), target_count: 8, target_window_days: 7 }),
    ).rejects.toThrow(/CHECK constraint failed/);
  });

  it("a second level at the same position in a branch", async () => {
    await expect(insertNode({ position: 1 })).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it("a node in a branch that doesn't exist", async () => {
    await expect(
      env.DB.prepare("INSERT INTO nodes (branch_id, position, title, finish_line, state) VALUES (?, ?, ?, ?, ?)")
        .bind(999_999, 1, "Test level", "Done", "locked")
        .run(),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/);
  });
});
