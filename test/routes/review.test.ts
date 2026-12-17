import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { addDays } from "../../src/game/dates";
import {
  addBranch,
  bannedEverywhere,
  card,
  checkIn,
  clearPlay,
  expectUnscored,
  get,
  move,
  number,
  section,
  startedOn,
  textOf,
  today,
  xpTotal,
} from "../helpers/play";

// clearPlay closes spans on the day they opened, which would read as a finish
// this week. Moving every span to 2000 keeps earlier tests' levels out of the week.
beforeEach(async () => {
  await clearPlay();
  await env.DB.prepare("UPDATE active_spans SET from_day = '2000-01-01', to_day = '2000-01-01'").run();
});

async function firstLevel(area: string, name: string, level: Parameters<typeof addBranch>[2][number]): Promise<number> {
  const [id] = await addBranch(area, name, [level, { title: `${level.title}, next` }]);
  if (id === undefined) throw new Error("no level");
  return id;
}

describe("GET /review", () => {
  it("is linked from the home screen as Sunday review", async () => {
    const { html } = await get("/");
    expect(html).toMatch(/<a class="header-link" href="\/review">Sunday review<\/a>/);
  });

  it("a busy week: check-ins in words, a finish with its XP, an effort finish without, and what's active and ready", async () => {
    const t = today();
    const walk = await firstLevel("physical-health", "Walking", {
      title: "Walk 20 minutes",
      target: { trackerLabel: "Walked twenty", kind: "rolling", count: 3, windowDays: 7 },
      xp: 40,
    });
    for (const n of [0, 1, 3, 6, 7]) await checkIn("Walked twenty", addDays(t, -n));
    const call = await firstLevel("relationships", "Friends", { title: "Call an old friend" });
    for (const id of [walk, call]) {
      await move("start", id);
      await move("finish", id);
    }
    const desk = await firstLevel("home", "Desk", { title: "Clear the desk" });
    await move("start", desk);

    const { status, html } = await get("/review");
    expect(status).toBe(200);
    expect(textOf(section(html, "Check-ins"))).toContain("Walked twenty: 4 of the last 7 days");
    const finished = section(html, "Finished this week");
    expect(textOf(card(finished, "Walk 20 minutes"))).toContain("Physical health · +40 XP");
    expectUnscored(card(finished, "Call an old friend"));
    expect(textOf(card(section(html, "Active"), "Clear the desk"))).toContain("Home · Started today");
    const ready = textOf(section(html, "Ready to start"));
    expect(ready).toContain("Walk 20 minutes, next");
    expect(ready).toContain("Call an old friend, next");
    expect(textOf(section(html, "Worth a look"))).toContain("Nothing has gone quiet.");
  });

  it("a stalled full-game level: no progress on its target for 2 weeks", async () => {
    const id = await firstLevel("work", "Inbox", {
      title: "Empty the inbox",
      target: { trackerLabel: "Inbox zero", kind: "total", count: 10 },
    });
    await move("start", id);
    await startedOn(id, addDays(today(), -15));
    const quiet = card(section((await get("/review")).html, "Worth a look"), "Empty the inbox");
    expect(textOf(quiet)).toContain("Work · Stalled: no progress on its target for 2 weeks.");
  });

  it("effort areas are never scored: a quiet effort level says so in words, never stalled", async () => {
    const id = await firstLevel("faith-and-spirituality", "Quiet", {
      title: "Sit quietly",
      target: { trackerLabel: "Sat quietly today", kind: "rolling", count: 3, windowDays: 7 },
    });
    await move("start", id);
    await startedOn(id, addDays(today(), -14));
    const { html } = await get("/review");
    const quiet = card(section(html, "Worth a look"), "Sit quietly");
    expect(textOf(quiet)).toContain("No check-ins on this one for 2 weeks.");
    expect(quiet.toLowerCase()).not.toContain("stall");
    expectUnscored(quiet);
    expectUnscored(card(section(html, "Active"), "Sit quietly"));
  });

  it("a shelved level is never stalled: it's listed as ready to start", async () => {
    const id = await firstLevel("money", "Budget", { title: "Write a budget" });
    await move("start", id);
    await startedOn(id, addDays(today(), -30));
    await move("shelve", id);
    const { html } = await get("/review");
    expect(textOf(section(html, "Worth a look"))).not.toContain("Write a budget");
    expect(textOf(card(section(html, "Ready to start"), "Write a budget"))).toContain("Budget · Money · Shelved");
  });

  it("is read-only: opening it writes nothing and gives no XP", async () => {
    const id = await firstLevel("home", "Garage", { title: "Sweep the garage" });
    await move("start", id);
    await startedOn(id, addDays(today(), -20));
    const before = await Promise.all([xpTotal(), number("SELECT count(*) AS n FROM active_spans"), number("SELECT count(*) AS n FROM checkins")]);
    await get("/review");
    expect(await Promise.all([xpTotal(), number("SELECT count(*) AS n FROM active_spans"), number("SELECT count(*) AS n FROM checkins")])).toEqual(before);
  });

  it("no streaks: uses none of ui.md's banned words", async () => {
    const text = textOf((await get("/review")).html).toLowerCase();
    for (const word of bannedEverywhere) expect(text).not.toContain(word);
  });
});
