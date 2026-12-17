import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../src/index";
import { getAreaBySlug } from "../../src/db/areas";
import { DID_NOT_FIT, goalInput, NO_ANSWER } from "../../src/routes/goals";
import { addBranch, bannedEverywhere, clearPlay, expectUnscored, get, number, textOf } from "../helpers/play";
import { sessionCookie, signedIn } from "../helpers/request";

// B-157: goal to branch, with the game master answering from src/gm/fake.ts
// (vitest.config.ts sets GAME_MASTER=fake). Nothing here calls Claude.

beforeEach(clearPlay);
afterEach(() => {
  vi.restoreAllMocks();
});

function unescape(html: string): string {
  return html.replaceAll("&#39;", "'").replaceAll("&quot;", '"');
}

async function postGoal(slug: string, fields: Record<string, string>): Promise<{ status: number; html: string }> {
  const res = await signedIn(`/areas/${slug}/goals`, { method: "POST", body: new URLSearchParams(fields) });
  return { status: res.status, html: unescape(await res.text()) };
}

const branchCount = (): Promise<number> => number("SELECT count(*) AS n FROM branches");

// Branches stay between tests in this file, so each test counts from its own start.
let before = 0;
beforeEach(async () => {
  before = await branchCount();
});

describe("GET /areas/:slug/goals/new", () => {
  it("shows the goal and the three questions, and links to the hand form", async () => {
    const { status, html } = await get("/areas/physical-health/goals/new");
    expect(status).toBe(200);
    const text = textOf(html);
    expect(text).toContain("Draft a branch from a goal");
    expect(text).toContain("Physical health");
    for (const name of ["goal", "now", "deadline", "obstacles"]) expect(html).toContain(`name="${name}"`);
    expect(text).toContain("Where are you now? (optional)");
    expect(text).toContain("What's gotten in the way before? (optional)");
    expect(html).toContain('href="/areas/physical-health/branches/new"');
    expect(html).toContain('src="/drafting.js"');
    expect(html).toContain("data-drafting-button");
  });

  it("an unknown area is the 404 page", async () => {
    expect((await get("/areas/nowhere/goals/new")).status).toBe(404);
  });

  it("is linked from every area page", async () => {
    const { html } = await get("/areas/faith-and-spirituality");
    expect(html).toContain('href="/areas/faith-and-spirituality/goals/new"');
    expect(textOf(html)).toContain("Draft a branch from a goal");
  });
});

describe("POST /areas/:slug/goals", () => {
  it("renders the add-branch form filled with the draft, XP and verbs, and saves nothing", async () => {
    const { status, html } = await postGoal("physical-health", { goal: "Run a 5K", now: "I walk", deadline: "", obstacles: "" });
    expect(status).toBe(200);
    expect(html).toContain('action="/areas/physical-health/branches"');
    expect(html).toContain('name="name" type="text" value="Run a 5K"');
    expect(html).toContain('value="Walked briskly after dinner, 3 of the last 7 days"');
    expect(html).toContain('name="xp-0" type="text" value="20"');
    expect(html).toContain('name="rows" value="3"');
    const text = textOf(html);
    expect(text).toContain("The game master's draft");
    expect(text).toContain("Nothing is saved until you do.");
    expect(text).toContain("Level 1: Walk three times a week");
    for (const word of bannedEverywhere) expect(text.toLowerCase()).not.toContain(word);
    expect(await branchCount()).toBe(before);
  });

  it("says plainly when the deadline isn't realistic", async () => {
    const { html } = await postGoal("physical-health", { goal: "Run a 5K", deadline: "2027-01-10" });
    expect(textOf(html)).toContain("That deadline is tight from where you're starting.");
    expect(html).toContain('value="2027-01-10"');
  });

  it("effort areas are never scored: an effort area's draft has no XP fields and nothing that scores", async () => {
    for (const slug of ["faith-and-spirituality", "hobbies"]) {
      const { status, html } = await postGoal(slug, { goal: "Join a small group" });
      expect(status).toBe(200);
      expect(html).not.toContain('name="xp-');
      expect(html).toContain('value="Read quietly 10 minutes, 5 of the last 7 days"');
      expectUnscored(html);
    }
  });

  it("the draft saves through the add-branch form, with level 1 available, never active (invariant 5)", async () => {
    await postGoal("physical-health", { goal: "Run a 5K" });
    expect(await branchCount()).toBe(before);
    const body = new URLSearchParams({ rows: "3", name: "Run a 5K", goal: "Run a 5K" });
    const levels = [
      ["Walk 20 minutes", "Walked 20 minutes, 3 of the last 7 days", "20"],
      ["Run a mile", "Ran a mile without stopping", "40"],
      ["Run a 5K", "Run a 5K: done", "150"],
    ];
    levels.forEach(([title = "", finish = "", xp = ""], i) => {
      body.set(`title-${String(i)}`, title);
      body.set(`finish-${String(i)}`, finish);
      body.set(`xp-${String(i)}`, xp);
    });
    const res = await signedIn("/areas/physical-health/branches", { method: "POST", body });
    expect(res.status).toBe(303);
    expect(await branchCount()).toBe(before + 1);
    const id = Number(res.headers.get("location")?.split("/").pop());
    expect(await number("SELECT count(*) AS n FROM nodes WHERE branch_id = ? AND state = 'active'", id)).toBe(0);
    expect(await number("SELECT count(*) AS n FROM nodes WHERE branch_id = ? AND position = 1 AND state = 'available'", id)).toBe(1);
  });

  it("a vague goal gets the sharpening question with a field to answer it, then a draft", async () => {
    const first = await postGoal("physical-health", { goal: "Be healthier" });
    expect(first.status).toBe(200);
    expect(textOf(first.html)).toContain("What would being healthier look like by spring?");
    expect(first.html).toContain('name="question" value="What would being healthier look like by spring?"');
    expect(first.html).toContain('name="answer"');
    expect(first.html).toContain('value="Be healthier"');

    const unanswered = await postGoal("physical-health", { goal: "Be healthier", question: "What would it look like?", answer: "" });
    expect(unanswered.status).toBe(422);
    expect(textOf(unanswered.html)).toContain("Answer the question, or change the goal.");

    const answered = await postGoal("physical-health", { goal: "Be healthier", question: "What would it look like?", answer: "Run a 5K" });
    expect(answered.status).toBe(200);
    expect(textOf(answered.html)).toContain("The game master's draft");
    expect(await branchCount()).toBe(before);
  });

  it("a draft that never fits the form: one plain sentence and the empty hand form", async () => {
    const { status, html } = await postGoal("physical-health", { goal: "Unfit goal" });
    expect(status).toBe(200);
    expect(textOf(html)).toContain(DID_NOT_FIT);
    expect(html).toContain('name="name" type="text" value=""');
    expect(await branchCount()).toBe(before);
  });

  it("an API error: one sentence, a link to the hand form, the goal kept, and no goal in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { status, html } = await postGoal("physical-health", { goal: "Get no answer", now: "Private words" });
    expect(status).toBe(502);
    expect(textOf(html)).toContain(NO_ANSWER);
    expect(html).toContain('href="/areas/physical-health/branches/new"');
    expect(html).toContain('value="Get no answer"');
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain("no answer");
    expect(logged).not.toContain("Private words");
  });

  it("a missing key: the same sentence, and no call", async () => {
    const res = await app.request(
      "/areas/physical-health/goals",
      { method: "POST", body: new URLSearchParams({ goal: "Run a 5K" }), headers: { cookie: await sessionCookie() } },
      { ...env, ANTHROPIC_API_KEY: "" },
    );
    expect(res.status).toBe(503);
    expect(textOf(unescape(await res.text()))).toContain(NO_ANSWER);
  });

  it("a missing goal or a bad deadline: the page again with the mistakes, 422", async () => {
    const { status, html } = await postGoal("physical-health", { goal: "", deadline: "next week" });
    expect(status).toBe(422);
    const text = textOf(html);
    expect(text).toContain("Write the goal.");
    expect(text).toContain("Pick a date, or leave it blank.");
    expect(html).toContain('href="#goal"');
  });

  it("an unknown area is the 404 page", async () => {
    const res = await signedIn("/areas/nowhere/goals", { method: "POST", body: new URLSearchParams({ goal: "Run" }) });
    expect(res.status).toBe(404);
  });

});

describe("goalInput: what the game master is sent (privacy.md § Claude API)", () => {
  const values = { goal: "Plan a date night", now: "", deadline: "", obstacles: "", question: "", answer: "" };

  it("a full-game area: the area, its branch names, today and what Rob typed", async () => {
    await addBranch("physical-health", "Walk more", [{ title: "Walk", finish: "Walked" }]);
    const area = await getAreaBySlug(env.DB, "physical-health");
    if (area === null) throw new Error("no area");
    const input = await goalInput(env.DB, area, values, "2027-01-02");
    expect(input).toMatchObject({ area: { name: "Physical health", mode: "full" }, ...values, today: "2027-01-02" });
    expect(input.branchNames).toContain("Walk more");
  });

  it("an effort area: only what Rob typed on the goal page, no branch names", async () => {
    await addBranch("marriage", "Plain effort branch", [{ title: "Talk", finish: "Talked" }]);
    const area = await getAreaBySlug(env.DB, "marriage");
    if (area === null) throw new Error("no area");
    expect((await goalInput(env.DB, area, values, "2027-01-02")).branchNames).toEqual([]);
  });
});
