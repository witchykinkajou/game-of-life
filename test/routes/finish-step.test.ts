import { beforeEach, describe, expect, it } from "vitest";
import { addBranch, card, clearPlay, expectUnscored, get, move, section, stateOf, textOf, xpEventsFor, xpTotal } from "../helpers/play";
import { signedIn } from "../helpers/request";

// Finish asks first: GET /nodes/:id/finish shows the step and saves nothing.
// POST /nodes/:id/finish (play.test.ts) is what finishes.

beforeEach(clearPlay);

async function started(area: string, branch: string, titles: string[], xp = 40): Promise<number[]> {
  const ids = await addBranch(
    area,
    branch,
    titles.map((title) => ({ title, xp })),
  );
  const first = ids[0];
  if (first === undefined) throw new Error("no level");
  await move("start", first);
  return ids;
}

describe("GET /nodes/:id/finish", () => {
  it("asks before finishing a full-game level, with its XP, and saves nothing", async () => {
    const [run] = await started("physical-health", "Run", ["Run a mile without stopping", "Run a 5K"]);
    if (run === undefined) throw new Error("no level");
    const before = await xpTotal();

    const { status, html } = await get(`/nodes/${String(run)}/finish`);
    expect(status).toBe(200);
    expect(html).toContain("<h1>Finish this level?</h1>");
    expect(html).toContain("Run a mile without stopping");
    expect(textOf(html)).toContain("Physical health · Run");
    expect(html).toContain("Finishing gives +40 XP. It can't be undone: the level stays done. The next level opens.");
    expect(html).toMatch(new RegExp(`<form method="post" action="/nodes/${String(run)}/finish"><button class="button" type="submit" aria-label="Finish: Run a mile without stopping">`));
    expect(html).toMatch(/<a class="button secondary" href="\/">Not yet<\/a>/);

    expect(await stateOf(run)).toBe("active");
    expect(await xpEventsFor(run)).toBe(0);
    expect(await xpTotal()).toBe(before);
  });

  it("does not mention the next level after a branch's goal", async () => {
    const [goal] = await started("work", "Ship", ["Ship the thing"]);
    if (goal === undefined) throw new Error("no level");
    const { html } = await get(`/nodes/${String(goal)}/finish`);
    expect(html).toContain("Finishing gives +40 XP. It can't be undone: the level stays done.</p>");
  });

  for (const slug of ["relationships", "hobbies"]) {
    it(`effort areas are never scored: the finish step shows no XP in ${slug}`, async () => {
      const [call] = await started(slug, `Keep in touch ${slug}`, [`Call a friend ${slug}`, `Host ${slug}`]);
      if (call === undefined) throw new Error("no level");
      const { status, html } = await get(`/nodes/${String(call)}/finish`);
      expect(status).toBe(200);
      expect(html).toContain("It can't be undone: the level stays done. The next level opens.");
      expectUnscored(html);
    });
  }

  it("the home screen's Finish opens the step, and the step's Finish finishes", async () => {
    const [walk] = await started("physical-health", "Walk", ["Walk after dinner"]);
    if (walk === undefined) throw new Error("no level");
    const home = card(section((await get("/")).html, "Active"), "Walk after dinner");
    expect(home).toMatch(new RegExp(`<a class="button" href="/nodes/${String(walk)}/finish" aria-label="Finish: Walk after dinner">Finish</a>`));

    const res = await move("finish", walk);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/?finished=${String(walk)}`);
    expect(await stateOf(walk)).toBe("done");
  });

  it("sends a done level to its finished line", async () => {
    const [done] = await started("home", "Fix", ["Fix the gate"]);
    if (done === undefined) throw new Error("no level");
    await move("finish", done);
    const res = await signedIn(`/nodes/${String(done)}/finish`);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/?finished=${String(done)}`);
  });

  it("refuses a level that isn't active, with the home screen and its message", async () => {
    const [, locked] = await started("money", "Budget", ["Write a budget", "Keep it a month"]);
    if (locked === undefined) throw new Error("no level");
    const { status, html } = await get(`/nodes/${String(locked)}/finish`);
    expect(status).toBe(409);
    expect(html).toContain("Start this one before finishing it.");
    expect(await stateOf(locked)).toBe("locked");
  });

  it("shows the not-found page for an unknown node or an id that isn't a safe whole number", async () => {
    for (const id of ["999999", "abc", "1.5", "-1", "12345678901234567890"]) {
      expect((await get(`/nodes/${id}/finish`)).status).toBe(404);
    }
  });
});
