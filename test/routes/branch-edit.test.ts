import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { getBranch } from "../../src/db/branches";
import { HAS_DONE_MESSAGE, HAS_DONE_MESSAGE_UNSCORED } from "../../src/game/branches";
import { addBranch, clearPlay, expectUnscored, get, move, number, stateOf, textOf, xpEventsFor, xpTotal } from "../helpers/play";
import { signedIn } from "../helpers/request";

// Editing and deleting a branch (game-rules.md § Editing a branch).

beforeEach(clearPlay);

type Row = Partial<Record<"id" | "title" | "finish" | "tracker" | "count" | "kind" | "window" | "reward" | "xp" | "remove", string>>;

function form(branch: Record<string, string>, rows: Row[]): URLSearchParams {
  const body = new URLSearchParams({ rows: String(rows.length), ...branch });
  rows.forEach((row, i) => {
    for (const [key, value] of Object.entries(row)) body.set(`${key}-${String(i)}`, value);
  });
  return body;
}

async function postForm(path: string, body: URLSearchParams): Promise<Response> {
  return signedIn(path, { method: "POST", body });
}

async function branchIdOf(nodeId: number): Promise<number> {
  return number("SELECT branch_id AS n FROM nodes WHERE id = ?", nodeId);
}

async function levels(branchId: number) {
  const branch = await getBranch(env.DB, branchId);
  if (branch === null) throw new Error("no branch");
  return branch.levels.map((level) => ({ id: level.id, position: level.position, title: level.title, state: level.state, xp: level.xp, target: level.target }));
}

function ids(list: number[]): [number, number, number] {
  const [a, b, c] = list;
  if (a === undefined || b === undefined || c === undefined) throw new Error("three levels expected");
  return [a, b, c];
}

async function threeLevels(area = "physical-health", name = "Run a 5K"): Promise<{ branch: number; a: number; b: number; c: number }> {
  const [a, b, c] = ids(
    await addBranch(area, name, [
      { title: "Walk 20 minutes", target: { kind: "rolling", count: 3, windowDays: 7, trackerLabel: "Walked 20 minutes" }, xp: 20 },
      { title: "Run a mile", xp: 40 },
      { title: "Run a 5K", xp: 150 },
    ]),
  );
  return { branch: await branchIdOf(a), a, b, c };
}

describe("GET /branches/:id/edit", () => {
  it("shows the branch as saved, with each level's id and a Remove box on levels nobody has started", async () => {
    const { branch, a, b } = await threeLevels();
    await move("start", a);
    const { status, html } = await get(`/branches/${String(branch)}/edit`);
    expect(status).toBe(200);
    expect(html).toContain("<h1>Edit branch</h1>");
    expect(html).toMatch(new RegExp(`<form method="post" action="/branches/${String(branch)}/edit" novalidate="">`));
    expect(html).toContain('value="Run a 5K"');
    expect(html).toContain(`name="id-0" value="${String(a)}"`);
    expect(html).toContain(`name="id-1" value="${String(b)}"`);
    // The started level: words only, its target and XP as text, no Remove.
    expect(html).not.toContain('name="remove-0"');
    expect(html).not.toContain('name="tracker-0"');
    expect(html).not.toContain('name="xp-0"');
    expect(textOf(html)).toContain("Walked 20 minutes: 3 of the last 7 days");
    expect(html).toContain("Started, so its target and XP stay as they are.");
    expect(html).toContain('name="remove-1"');
    expect(html).toContain('name="xp-1" type="text" value="40"');
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
  });

  it("effort areas are never scored: the edit form shows no XP", async () => {
    const [first] = await addBranch("faith-and-spirituality", "Morning prayer", [{ title: "Pray ten minutes" }, { title: "Join a group" }]);
    if (first === undefined) throw new Error("no level");
    await move("start", first);
    const { html } = await get(`/branches/${String(await branchIdOf(first))}/edit`);
    expect(html).toContain("Started, so its target stays as it is.");
    expectUnscored(html);
  });

  it("shows the not-found page for an unknown branch or a bad id", async () => {
    for (const id of ["999999", "abc", "1.5", "12345678901234567890"]) {
      expect((await get(`/branches/${id}/edit`)).status).toBe(404);
      expect((await postForm(`/branches/${id}/edit`, form({ name: "x" }, []))).status).toBe(404);
    }
  });
});

describe("POST /branches/:id/edit", () => {
  it("saves new words for the branch and its levels, keeping each level's id", async () => {
    const { branch, a, b, c } = await threeLevels();
    const res = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Run a 5K race", goal: "Run 5K without stopping", deadline: "2027-03-31" }, [
        { id: String(a), title: "Walk 25 minutes", finish: "Walked 25 minutes, 3 of 7", tracker: "Walked 20 minutes", count: "4", kind: "rolling", window: "7", xp: "25" },
        { id: String(b), title: "Run a mile", finish: "Ran a mile", xp: "40" },
        { id: String(c), title: "Run a 5K", finish: "Ran a 5K", reward: "New shoes", xp: "150" },
      ]),
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/branches/${String(branch)}`);
    const saved = await getBranch(env.DB, branch);
    expect(saved?.name).toBe("Run a 5K race");
    expect(saved?.goal).toBe("Run 5K without stopping");
    expect(saved?.deadline).toBe("2027-03-31");
    expect(saved?.levels.map((level) => [level.id, level.title, level.state, level.xp])).toEqual([
      [a, "Walk 25 minutes", "available", 25],
      [b, "Run a mile", "locked", 40],
      [c, "Run a 5K", "locked", 150],
    ]);
    expect(saved?.levels[0]?.target).toMatchObject({ kind: "rolling", count: 4, windowDays: 7 });
    expect(saved?.levels[2]?.reward).toBe("New shoes");
  });

  it("XP never goes down: a started level keeps its target and XP whatever is posted, and a done level's XP event is untouched", async () => {
    const { branch, a, b, c } = await threeLevels();
    await move("start", a);
    await move("finish", a);
    await move("start", b);
    const total = await xpTotal();
    const res = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Run a 5K" }, [
        { id: String(a), title: "Walk twenty minutes", finish: "Walked, done", tracker: "Something else", count: "1", kind: "total", xp: "999", remove: "yes" },
        { id: String(b), title: "Run one mile", finish: "Ran a mile", xp: "1" },
        { id: String(c), title: "Run a 5K", finish: "Ran a 5K", xp: "150" },
      ]),
    );
    expect(res.status).toBe(303);
    const after = await levels(branch);
    expect(after.map((level) => [level.id, level.title, level.state, level.xp])).toEqual([
      [a, "Walk twenty minutes", "done", 20],
      [b, "Run one mile", "active", 40],
      [c, "Run a 5K", "locked", 150],
    ]);
    expect(after[0]?.target).toMatchObject({ kind: "rolling", count: 3, windowDays: 7 });
    expect(await xpEventsFor(a)).toBe(1);
    expect(await xpTotal()).toBe(total);
  });

  it("removes a level nobody has started, renumbers the rest, and opens the new first level", async () => {
    const { branch, a, b, c } = await threeLevels();
    const res = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Run a 5K" }, [
        { id: String(a), title: "Walk 20 minutes", finish: "Walked", remove: "yes" },
        { id: String(b), title: "Run a mile", finish: "Ran a mile", xp: "40" },
        { id: String(c), title: "Run a 5K", finish: "Ran a 5K", xp: "150" },
      ]),
    );
    expect(res.status).toBe(303);
    expect((await levels(branch)).map((level) => [level.id, level.position, level.state])).toEqual([
      [b, 1, "available"],
      [c, 2, "locked"],
    ]);
    expect(await number("SELECT count(*) AS n FROM nodes WHERE id = ?", a)).toBe(0);
  });

  it("adds a level after the last: locked behind an active level, available after a finished branch", async () => {
    const [only] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once", xp: 20 }]);
    if (only === undefined) throw new Error("no level");
    const branch = await branchIdOf(only);
    await move("start", only);
    const add = (title: string) =>
      postForm(
        `/branches/${String(branch)}/edit`,
        form({ name: "Inbox" }, [
          { id: String(only), title: "Inbox to zero once", finish: "Empty once" },
          { title, finish: `${title}, done`, xp: "40" },
        ]),
      );
    expect((await add("Inbox to zero on Fridays")).status).toBe(303);
    expect((await levels(branch)).map((level) => [level.title, level.state])).toEqual([
      ["Inbox to zero once", "active"],
      ["Inbox to zero on Fridays", "locked"],
    ]);

    const [, friday] = (await levels(branch)).map((level) => level.id);
    if (friday === undefined) throw new Error("no level");
    await move("finish", only);
    await move("start", friday);
    await move("finish", friday);
    const res = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Inbox" }, [
        { id: String(only), title: "Inbox to zero once", finish: "Empty once" },
        { id: String(friday), title: "Inbox to zero on Fridays", finish: "Fridays" },
        { title: "Inbox to zero daily", finish: "Every day for a week", xp: "80" },
      ]),
    );
    expect(res.status).toBe(303);
    expect((await levels(branch)).map((level) => [level.title, level.state, level.position])).toEqual([
      ["Inbox to zero once", "done", 1],
      ["Inbox to zero on Fridays", "done", 2],
      ["Inbox to zero daily", "available", 3],
    ]);
  });

  it("keeps a level the form left out, and ignores a row naming another branch's level", async () => {
    const { branch, a, b, c } = await threeLevels();
    const [other] = await addBranch("money", "Budget", [{ title: "Write a budget", xp: 20 }]);
    if (other === undefined) throw new Error("no level");
    const res = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Run a 5K" }, [
        { id: String(a), title: "Walk 20 minutes", finish: "Walked", xp: "20" },
        { id: String(other), title: "Stolen", finish: "Stolen", xp: "20" },
      ]),
    );
    expect(res.status).toBe(303);
    expect((await levels(branch)).map((level) => level.id)).toEqual([a, b, c]);
    expect((await levels(await branchIdOf(other))).map((level) => level.title)).toEqual(["Write a budget"]);
  });

  it("refuses removing every level, and an empty title, and saves nothing", async () => {
    const { branch, a, b, c } = await threeLevels();
    const before = await levels(branch);
    const none = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "Run a 5K" }, [a, b, c].map((id) => ({ id: String(id), title: "x", finish: "x", xp: "1", remove: "yes" }))),
    );
    expect(none.status).toBe(422);
    expect(await none.text()).toContain("Keep at least one level.");

    const blank = await postForm(
      `/branches/${String(branch)}/edit`,
      form({ name: "" }, [{ id: String(a), title: "", finish: "Walked", xp: "20" }]),
    );
    expect(blank.status).toBe(422);
    const html = await blank.text();
    expect(html).toContain("Give the branch a name.");
    expect(html).toContain("Give this level a title.");
    expect(await levels(branch)).toEqual(before);
  });

  it("Add a level shows one more row and saves nothing", async () => {
    const { branch, a } = await threeLevels();
    const body = form({ name: "Renamed", intent: "add-level" }, [{ id: String(a), title: "Walk 20 minutes", finish: "Walked" }]);
    const res = await postForm(`/branches/${String(branch)}/edit`, body);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.match(/<fieldset class="level"/g)).toHaveLength(2);
    expect((await getBranch(env.DB, branch))?.name).toBe("Run a 5K");
  });
});

describe("the branch page and All areas", () => {
  it("the branch page links to Edit and Delete, and All areas links each branch", async () => {
    const { branch } = await threeLevels("home", "Fix the porch");
    const page = await get(`/branches/${String(branch)}`);
    expect(page.html).toContain(`href="/branches/${String(branch)}/edit"`);
    expect(page.html).toContain(`href="/branches/${String(branch)}/delete"`);
    const areas = await get("/areas");
    expect(areas.html).toMatch(new RegExp(`<a href="/branches/${String(branch)}">Fix the porch</a>`));
  });
});

describe("deleting a branch", () => {
  it("asks first, then deletes the branch, its levels and their active days, and keeps check-ins", async () => {
    const { branch, a } = await threeLevels("physical-health", "Swim");
    await move("start", a);
    await env.DB.prepare(
      "INSERT INTO checkins (tracker_id, day, source, created_at) VALUES ((SELECT id FROM trackers WHERE slug = 'walked-20-minutes'), '2027-01-02', 'test', '2027-01-02T12:00:00Z')",
    ).run();
    const ask = await get(`/branches/${String(branch)}/delete`);
    expect(ask.status).toBe(200);
    expect(ask.html).toContain("<h1>Delete branch?</h1>");
    expect(ask.html).toContain("This deletes the branch and its 3 levels. It can't be undone. Your check-ins stay.");
    expect(ask.html).toContain(`<form method="post" action="/branches/${String(branch)}/delete">`);
    expect(ask.html).toMatch(new RegExp(`<a class="button secondary" href="/branches/${String(branch)}">Keep it</a>`));
    expect(await stateOf(a)).toBe("active");

    const res = await signedIn(`/branches/${String(branch)}/delete`, { method: "POST" });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/");
    expect(await getBranch(env.DB, branch)).toBeNull();
    expect(await number("SELECT count(*) AS n FROM nodes WHERE branch_id = ?", branch)).toBe(0);
    expect(await number("SELECT count(*) AS n FROM active_spans WHERE node_id = ?", a)).toBe(0);
    expect(await number("SELECT count(*) AS n FROM checkins WHERE day = '2027-01-02'")).toBe(1);
    expect((await get(`/branches/${String(branch)}`)).status).toBe(404);
  });

  it("XP never goes down: a branch with a done level can't be deleted, and nothing changes", async () => {
    const { branch, a } = await threeLevels("work", "Ship it");
    await move("start", a);
    await move("finish", a);
    const total = await xpTotal();
    const ask = await get(`/branches/${String(branch)}/delete`);
    expect(ask.html).toContain(HAS_DONE_MESSAGE);
    expect(ask.html).not.toContain(`action="/branches/${String(branch)}/delete"`);

    const res = await signedIn(`/branches/${String(branch)}/delete`, { method: "POST" });
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(HAS_DONE_MESSAGE);
    expect(await getBranch(env.DB, branch)).not.toBeNull();
    expect(await xpTotal()).toBe(total);
  });

  it("effort areas are never scored: the refusal says no XP", async () => {
    const [first] = await addBranch("marriage", "Date night", [{ title: "Plan a date night" }]);
    if (first === undefined) throw new Error("no level");
    await move("start", first);
    await move("finish", first);
    const { html } = await get(`/branches/${String(await branchIdOf(first))}/delete`);
    expect(html).toContain(HAS_DONE_MESSAGE_UNSCORED);
    expectUnscored(html);
  });

  it("shows the not-found page for an unknown branch or a bad id", async () => {
    for (const id of ["999999", "abc", "1.5", "12345678901234567890"]) {
      expect((await get(`/branches/${id}/delete`)).status).toBe(404);
      expect((await signedIn(`/branches/${id}/delete`, { method: "POST" })).status).toBe(404);
    }
  });
});
