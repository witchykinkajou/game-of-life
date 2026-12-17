import { env } from "cloudflare:workers";
import { getAreaBySlug } from "../src/db/areas";
import { createBranch, type NewLevel } from "../src/db/branches";
import type { NodeState } from "../src/game/nodes";

// Invented, plain example branches for the tree view tests. createBranch saves
// them the way the add-branch form does; no route changes a state yet, so the
// states are set here with SQL.

const now = new Date("2027-01-04T15:00:00Z");

type Level = Omit<NewLevel, "state" | "reward" | "target"> & {
  state: NodeState;
  reward?: string;
  target?: NewLevel["target"];
};

export async function addBranch(
  slug: string,
  branch: { name: string; goal?: string; reward?: string; deadline?: string },
  levels: Level[],
): Promise<number> {
  const area = await getAreaBySlug(env.DB, slug);
  if (area === null) throw new Error(`no area ${slug}`);
  const id = await createBranch(
    env.DB,
    {
      areaId: area.id,
      name: branch.name,
      goal: branch.goal ?? null,
      reward: branch.reward ?? null,
      deadline: branch.deadline ?? null,
      levels: levels.map((level) => ({
        title: level.title,
        finishLine: level.finishLine,
        target: level.target ?? null,
        xp: level.xp,
        reward: level.reward ?? null,
        state: "locked",
      })),
    },
    now,
  );
  await env.DB.batch(
    levels.map((level, i) =>
      env.DB.prepare("UPDATE nodes SET state = ? WHERE branch_id = ? AND position = ?").bind(level.state, id, i + 1),
    ),
  );
  return id;
}

/** A 4-level full-game branch in mixed states: done, active, locked, locked. */
export function addRun(): Promise<number> {
  return addBranch(
    "physical-health",
    { name: "Run a 5K", goal: "Run a 5K without stopping", reward: "New running shoes", deadline: "2027-03-31" },
    [
      {
        title: "Walk 20 minutes",
        finishLine: "Walked 20 minutes, 3 of the last 7 days",
        target: { trackerLabel: "Walked 20 minutes", kind: "rolling", count: 3, windowDays: 7 },
        xp: 20,
        state: "done",
      },
      { title: "Run a mile", finishLine: "Ran a mile without stopping", xp: 40, state: "active" },
      {
        title: "Run 3K",
        finishLine: "Ran 3K without stopping",
        target: { trackerLabel: "Ran today", kind: "total", count: 6 },
        xp: 80,
        state: "locked",
      },
      { title: "Run a 5K", finishLine: "Ran 5K without stopping", xp: 150, reward: "New running shoes", state: "locked" },
    ],
  );
}

/** A second full-game branch: a shelved level, and a level with no XP. No goal, reward or deadline. */
export function addStretch(): Promise<number> {
  return addBranch("physical-health", { name: "Stretch" }, [
    { title: "Stretch 5 minutes", finishLine: "Stretched 10 times", xp: 20, state: "done" },
    { title: "Touch my toes", finishLine: "Touched my toes without bending my knees", xp: 40, state: "shelved" },
    { title: "Hold a plank", finishLine: "Held a plank for a minute", xp: null, state: "locked" },
  ]);
}

export function addTidy(): Promise<number> {
  return addBranch("home", { name: "Tidy the garage" }, [
    { title: "Clear one shelf", finishLine: "One shelf is empty", xp: 20, state: "available" },
    { title: "Sort the boxes", finishLine: "Every box has a label", xp: 40, state: "locked" },
  ]);
}

/** An effort branch. Its first level has XP stored on purpose: the page must still show none. */
export function addQuiet(): Promise<number> {
  return addBranch("faith-and-spirituality", { name: "Ten quiet minutes", goal: "A quiet start to the day" }, [
    {
      title: "Ten quiet minutes",
      finishLine: "Sat quietly 5 of the last 7 days, for two weeks",
      target: { trackerLabel: "Sat quietly", kind: "rolling", count: 5, windowDays: 7 },
      xp: 30,
      state: "active",
    },
    { title: "A reading plan", finishLine: "Finished a 30-day reading plan", xp: null, state: "locked" },
  ]);
}

export function addSongs(): Promise<number> {
  return addBranch("hobbies", { name: "Learn guitar", reward: "A new set of strings" }, [
    { title: "Learn one song", finishLine: "Played one song start to end", xp: 25, state: "shelved" },
    { title: "Learn three songs", finishLine: "Played three songs start to end", xp: null, state: "locked" },
  ]);
}
