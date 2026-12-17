import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { getBranch, removeBranch, saveBranchEdit, startedKey, type Branch } from "../../src/db/branches";
import { saveFinish, saveStart } from "../../src/db/nodes";
import { validateEdit, valuesFromBranch } from "../../src/routes/branch-form";
import { activeCount, addBranch, number, stateOf } from "../helpers/play";

// An edit or a delete decided on one state of the branch saves nothing if a
// level was started, shelved or finished before the write (a second tab).

const today = "2027-01-04";
const now = new Date("2027-01-04T15:00:00Z");

async function branchOf(title: string): Promise<{ branch: Branch; first: number; second: number }> {
  const [first, second] = await addBranch("work", `Branch for ${title}`, [{ title, xp: 40 }, { title: `${title}, next`, xp: 40 }]);
  if (first === undefined || second === undefined) throw new Error("no levels");
  const id = await number("SELECT branch_id AS n FROM nodes WHERE id = ?", first);
  const branch = await getBranch(env.DB, id);
  if (branch === null) throw new Error("no branch");
  return { branch, first, second };
}

function renamed(branch: Branch, name: string, removeFirst = false) {
  const values = valuesFromBranch(branch);
  values.name = name;
  const firstRow = values.levels[0];
  if (removeFirst && firstRow !== undefined) firstRow.remove = true;
  const result = validateEdit(values, branch);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.edit;
}

describe("startedKey", () => {
  it("lists started levels by id with their states", () => {
    expect(
      startedKey([
        { id: 9, state: "active" },
        { id: 3, state: "done" },
        { id: 4, state: "locked" },
        { id: 5, state: "available" },
        { id: 7, state: "shelved" },
      ]),
    ).toBe("3:done,7:shelved,9:active");
    expect(startedKey([{ id: 1, state: "available" }])).toBe("");
  });
});

describe("saveBranchEdit", () => {
  it("saves an edit decided on the branch as it is", async () => {
    const { branch } = await branchOf("Edit me");
    expect(await saveBranchEdit(env.DB, renamed(branch, "Edited"), now)).toEqual({ saved: true });
    expect((await getBranch(env.DB, branch.id))?.name).toBe("Edited");
  });

  it("saves nothing if a level was started after the edit was decided, removal included", async () => {
    const { branch, first } = await branchOf("Race me");
    const edit = renamed(branch, "Lost", true);
    await saveStart(env.DB, { nodeId: first, from: "available", activeCount: await activeCount(), today });
    expect(await saveBranchEdit(env.DB, edit, now)).toEqual({ saved: false });
    const after = await getBranch(env.DB, branch.id);
    expect(after?.name).toBe("Branch for Race me");
    expect(after?.levels.map((level) => [level.id, level.position, level.state])).toEqual([
      [first, 1, "active"],
      [branch.levels[1]?.id, 2, "locked"],
    ]);
  });
});

describe("removeBranch", () => {
  it("saves nothing once a level is done, so its XP event keeps its node", async () => {
    const { branch, first } = await branchOf("Finish me first");
    await saveStart(env.DB, { nodeId: first, from: "available", activeCount: await activeCount(), today });
    await saveFinish(env.DB, { nodeId: first, today, now, xp: { nodeId: first, amount: 40, reason: "node-finished" }, unlocks: null });
    expect(await removeBranch(env.DB, branch.id)).toEqual({ saved: false });
    expect(await stateOf(first)).toBe("done");
    expect(await getBranch(env.DB, branch.id)).not.toBeNull();
  });
});
