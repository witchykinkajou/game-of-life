import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays } from "../../src/game/dates";
import { levelProgress } from "../../src/game/xp";
import {
  activeCount,
  addBranch,
  bannedEverywhere,
  card,
  checkIn,
  clearPlay,
  expectUnscored,
  get,
  hasSection,
  move,
  number,
  post,
  section,
  startedOn,
  stateOf,
  textOf,
  today,
  xpEventsFor,
  xpTotal,
} from "../helpers/play";

const CAP_MESSAGE = "You have 3 active. Finish or shelve one first.";

beforeEach(clearPlay);

afterEach(() => {
  vi.useRealTimers();
});

function expectRedirect(res: Response, to: string): void {
  expect(res.status).toBe(303);
  expect(res.headers.get("location")).toBe(to);
}

async function spans(nodeId: number): Promise<{ from: string; to: string | null }[]> {
  const { results } = await env.DB.prepare("SELECT from_day, to_day FROM active_spans WHERE node_id = ? ORDER BY id").bind(nodeId).all();
  return results.map((row) => {
    const from = row["from_day"];
    const to = row["to_day"];
    if (typeof from !== "string" || !(to === null || typeof to === "string")) throw new Error("bad span row");
    return { from, to };
  });
}

/** Three one-level full-game branches, all started. */
async function threeActive(): Promise<number[]> {
  const ids: number[] = [];
  for (const title of ["Clear the desk", "File the receipts", "Fix the gate"]) {
    const [id] = await addBranch("home", title, [{ title }]);
    if (id === undefined) throw new Error("no level");
    expectRedirect(await move("start", id), "/");
    ids.push(id);
  }
  expect(await activeCount()).toBe(3);
  return ids;
}

describe("POST /nodes/:id/start", () => {
  it("starts an available node: it shows under Active with its area, finish line and progress", async () => {
    const [walk] = await addBranch("physical-health", "Get moving", [
      { title: "Walk 20 minutes", finish: "Walked 20 minutes, 3 of the last 7 days", target: { trackerLabel: "Walked 20 minutes", kind: "rolling", count: 3, windowDays: 7 } },
      { title: "Run a mile" },
    ]);
    if (walk === undefined) throw new Error("no level");

    expectRedirect(await move("start", walk), "/");
    expect(await stateOf(walk)).toBe("active");
    expect(await spans(walk)).toEqual([{ from: today(), to: null }]);

    const { status, html } = await get("/");
    expect(status).toBe(200);
    const active = card(section(html, "Active"), "Walk 20 minutes");
    expect(active).toContain("Physical health");
    expect(active).toContain("Walked 20 minutes, 3 of the last 7 days");
    expect(textOf(active)).toContain("Walked 20 minutes: 0 of the last 7 days");
    // Finish opens the finish step first (game-rules.md § Node states).
    expect(active).toContain(`href="/nodes/${String(walk)}/finish"`);
    expect(active).not.toContain(`action="/nodes/${String(walk)}/finish"`);
    expect(active).toContain(`action="/nodes/${String(walk)}/shelve"`);
    expect(section(html, "Active")).not.toContain("Run a mile");
  });

  it("at most 3 active nodes: a fourth start is refused with the message and nothing changes", async () => {
    await threeActive();
    const [fourth] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (fourth === undefined) throw new Error("no level");
    const spansBefore = await number("SELECT count(*) AS n FROM active_spans");

    const res = await move("start", fourth);
    expect(res.status).toBe(409);
    const html = await res.text();
    expect(html).toContain(CAP_MESSAGE);
    expect(await stateOf(fourth)).toBe("available");
    expect(await activeCount()).toBe(3);
    expect(await number("SELECT count(*) AS n FROM active_spans")).toBe(spansBefore);
    // The refusal page is the home screen, with the three still active.
    expect(section(html, "Active").match(/<li class="card/g)).toHaveLength(3);
  });

  it("at most 3 active nodes: a shelved node can't come back at the cap either", async () => {
    const [shelved] = await addBranch("money", "Spend less", [{ title: "Track spending" }]);
    if (shelved === undefined) throw new Error("no level");
    await move("start", shelved);
    await move("shelve", shelved);
    await threeActive();

    const res = await move("start", shelved);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(CAP_MESSAGE);
    expect(await stateOf(shelved)).toBe("shelved");
  });

  it("at most 3 active nodes: adding a branch at the cap makes its first level available, not active", async () => {
    await threeActive();
    const [first] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }, { title: "Inbox to zero weekly" }]);
    if (first === undefined) throw new Error("no level");
    expect(await stateOf(first)).toBe("available");
    expect(await activeCount()).toBe(3);
  });

  it("refuses a locked level with a plain message, and a done one", async () => {
    const [one, two] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }, { title: "Inbox to zero weekly" }]);
    if (one === undefined || two === undefined) throw new Error("no levels");

    const locked = await move("start", two);
    expect(locked.status).toBe(409);
    expect(await locked.text()).toContain("Finish the level before this one first.");
    expect(await stateOf(two)).toBe("locked");

    await move("start", one);
    await move("finish", one);
    const done = await move("start", one);
    expect(done.status).toBe(409);
    expect(await done.text()).toContain("This one is already done.");
    expect(await stateOf(one)).toBe("done");
  });

  it("shows the not-found page for an unknown node or an id that isn't a safe whole number", async () => {
    for (const action of ["start", "shelve", "finish"] as const) {
      expect((await move(action, 999_999)).status).toBe(404);
      for (const id of ["abc", "1.5", "-1", "12345678901234567890"]) {
        expect((await post(`/nodes/${id}/${action}`)).status).toBe(404);
      }
    }
  });

  it("at most 3 active nodes: a second Start on an active node is refused, with one open span and the count unchanged", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (id === undefined) throw new Error("no level");
    expectRedirect(await move("start", id), "/");
    const again = await move("start", id);
    expect(again.status).toBe(409);
    expect(await again.text()).toContain("This one is already active.");
    expect(await activeCount()).toBe(1);
    expect(await spans(id)).toEqual([{ from: today(), to: null }]);
  });

  it("changes nothing on a GET", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (id === undefined) throw new Error("no level");
    expect((await get(`/nodes/${String(id)}/start`)).status).toBe(404);
    expect(await stateOf(id)).toBe("available");
  });
});

describe("POST /nodes/:id/shelve", () => {
  it("shelves an active node: it leaves Active, shows under Available as shelved, and its span closes today", async () => {
    const [id] = await addBranch("money", "Spend less", [{ title: "Track spending" }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);

    expectRedirect(await move("shelve", id), "/");
    expect(await stateOf(id)).toBe("shelved");
    expect(await spans(id)).toEqual([{ from: today(), to: today() }]);

    const { html } = await get("/");
    expect(hasSection(html, "Active")).toBe(false);
    const item = card(section(html, "Available"), "Track spending");
    expect(textOf(item)).toContain("Shelved");
    expect(item).toContain(`action="/nodes/${String(id)}/start"`);
  });

  it("keeps everything counted: check-ins from before the shelve still count once it's started again", async () => {
    const [id] = await addBranch("physical-health", "Get moving", [
      { title: "Walk 20 minutes", target: { trackerLabel: "Walked 20 minutes", kind: "total", count: 6 } },
    ]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    await startedOn(id, addDays(today(), -10));
    await checkIn("Walked 20 minutes", addDays(today(), -9));
    await checkIn("Walked 20 minutes", addDays(today(), -8));
    await move("shelve", id);
    // While shelved: doesn't count (game-rules.md § Node states, Reading).
    await env.DB.prepare("UPDATE active_spans SET to_day = ? WHERE node_id = ?").bind(addDays(today(), -5), id).run();
    await checkIn("Walked 20 minutes", addDays(today(), -2));

    expectRedirect(await move("start", id), "/");
    await checkIn("Walked 20 minutes", today());
    expect(await spans(id)).toEqual([
      { from: addDays(today(), -10), to: addDays(today(), -5) },
      { from: today(), to: null },
    ]);
    const { html } = await get("/");
    expect(textOf(card(section(html, "Active"), "Walk 20 minutes"))).toContain("Walked 20 minutes: 3 of 6");
  });

  it("refuses a node that isn't active", async () => {
    const [id] = await addBranch("money", "Spend less", [{ title: "Track spending" }]);
    if (id === undefined) throw new Error("no level");
    const res = await move("shelve", id);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain("Only an active node can be shelved.");
    expect(await stateOf(id)).toBe("available");
  });
});

describe("POST /nodes/:id/finish", () => {
  it("finishes a full-game node: one XP event, done, the next level available and not active, and one line saying so", async () => {
    const [run, next, after] = await addBranch("physical-health", "Run a 5K", [
      { title: "Run a mile", finish: "Ran a mile without stopping", xp: 40 },
      { title: "Run 3K", xp: 80 },
      { title: "Run a 5K", xp: 150 },
    ]);
    if (run === undefined || next === undefined || after === undefined) throw new Error("no levels");
    const xpBefore = await xpTotal();
    await move("start", run);

    const res = await move("finish", run);
    expectRedirect(res, `/?finished=${String(run)}`);
    expect(await stateOf(run)).toBe("done");
    expect(await xpEventsFor(run)).toBe(1);
    expect(await number("SELECT amount AS n FROM xp_events WHERE node_id = ?", run)).toBe(40);
    expect(await xpTotal()).toBe(xpBefore + 40);
    expect(await stateOf(next)).toBe("available");
    expect(await stateOf(after)).toBe("locked");
    expect(await spans(run)).toEqual([{ from: today(), to: today() }]);

    const { html } = await get(`/?finished=${String(run)}`);
    expect(html).toMatch(/<p class="notice" role="status">Finished: Run a mile\. \+40 XP<\/p>/);
    // ui.md principle 2: the line, then the next node to choose from, right under it.
    const nextCard = card(html, "Run 3K");
    expect(nextCard).toContain(`action="/nodes/${String(next)}/start"`);
    expect(html.indexOf(nextCard)).toBeGreaterThan(html.indexOf('class="notice"'));
    expect(hasSection(html, "Available")).toBe(false);
    expect(hasSection(html, "Active")).toBe(false);
    // Without the finished line, it's an ordinary available node.
    expect(card(section((await get("/")).html, "Available"), "Run 3K")).toContain(`action="/nodes/${String(next)}/start"`);
  });

  it("effort areas are never scored: finishing an effort node writes no XP event and says so without XP", async () => {
    for (const slug of ["relationships", "hobbies"]) {
      const [call, host] = await addBranch(slug, `Keep in touch ${slug}`, [{ title: `Call a friend ${slug}` }, { title: `Host a dinner ${slug}` }]);
      if (call === undefined || host === undefined) throw new Error("no levels");
      const xpBefore = await xpTotal();
      await move("start", call);

      expectRedirect(await move("finish", call), `/?finished=${String(call)}`);
      expect(await stateOf(call)).toBe("done");
      expect(await xpEventsFor(call)).toBe(0);
      expect(await xpTotal()).toBe(xpBefore);
      expect(await stateOf(host)).toBe("available");

      const { html } = await get(`/?finished=${String(call)}`);
      expect(html).toContain(`<p class="notice" role="status">Finished: Call a friend ${slug}.</p>`);
      expect(html).not.toMatch(/Finished: [^<]*XP/);
      expectUnscored(card(html, `Host a dinner ${slug}`));
      expect(html.indexOf(`Host a dinner ${slug}`)).toBeGreaterThan(html.indexOf('class="notice"'));
    }
  });

  it("XP never goes down: finishing twice gives the XP once, and the second tap shows the finished line again", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once", xp: 20 }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    await move("finish", id);
    // A double tap: the browser shows the second response, so it keeps the moment.
    expectRedirect(await move("finish", id), `/?finished=${String(id)}`);
    expect(await xpEventsFor(id)).toBe(1);
    expect((await get(`/?finished=${String(id)}`)).html).toContain("Finished: Inbox to zero once. +20 XP");
  });

  it("refuses a node that isn't active, and gives no XP", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once", xp: 20 }]);
    if (id === undefined) throw new Error("no level");
    const res = await move("finish", id);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain("Start this one before finishing it.");
    expect(await stateOf(id)).toBe("available");
    expect(await xpEventsFor(id)).toBe(0);
  });

  it("finishing the goal level unlocks nothing", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    expectRedirect(await move("finish", id), `/?finished=${String(id)}`);
    const { html } = await get(`/?finished=${String(id)}`);
    expect(html).toContain("Finished: Inbox to zero once. +20 XP");
    expect(hasSection(html, "Available")).toBe(false);
    expect(hasSection(html, "Active")).toBe(false);
  });

  it("effort areas are never scored: an XP number left on an undecided node is never shown or given", async () => {
    const [id] = await addBranch("hobbies", "Paint", [{ title: "Paint a small canvas" }]);
    if (id === undefined) throw new Error("no level");
    // As if Rob had moved the area from full to undecided after writing the node.
    await env.DB.prepare("UPDATE nodes SET xp = 40 WHERE id = ?").bind(id).run();
    expectUnscored(card(section((await get("/")).html, "Available"), "Paint a small canvas"));
    await move("start", id);
    expectUnscored(card(section((await get("/")).html, "Active"), "Paint a small canvas"));
    await move("finish", id);
    expect(await xpEventsFor(id)).toBe(0);
    expect((await get(`/?finished=${String(id)}`)).html).toContain("Finished: Paint a small canvas.</p>");
  });

  it("shows no finished line for a node that isn't done, or a malformed id", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    for (const query of [`?finished=${String(id)}`, "?finished=abc", "?finished=99999999999999999999", "?finished="]) {
      const { status, html } = await get(`/${query}`);
      expect(status).toBe(200);
      expect(html).not.toContain('class="notice"');
    }
  });
});

describe("XP never goes down: across any sequence of starts, shelves and finishes", () => {
  it("total XP and the level never drop, and at most 3 are ever active", async () => {
    const ids = [
      ...(await addBranch("physical-health", "Run", [{ title: "R1", xp: 20 }, { title: "R2", xp: 40 }, { title: "R3", xp: 80 }])),
      ...(await addBranch("money", "Save", [{ title: "S1", xp: 20 }, { title: "S2", xp: 150 }])),
      ...(await addBranch("work", "Ship", [{ title: "W1", xp: 40 }, { title: "W2", xp: 80 }])),
      ...(await addBranch("marriage", "Dates", [{ title: "D1" }, { title: "D2" }])),
    ];
    const actions = ["start", "shelve", "finish"] as const;
    // A fixed pseudo-random walk, so a failure can be replayed.
    let seed = 7;
    const next = (n: number): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % n;
    };
    let lastXp = await xpTotal();
    let lastLevel = 0;
    for (let step = 0; step < 80; step += 1) {
      const id = ids[next(ids.length)];
      const action = actions[next(actions.length)];
      if (id === undefined || action === undefined) throw new Error("bad pick");
      const res = await move(action, id);
      expect([303, 409]).toContain(res.status);

      const xp = await xpTotal();
      expect(xp).toBeGreaterThanOrEqual(lastXp);
      lastXp = xp;
      const { html } = await get("/");
      const level = Number(/<h1>Level (\d+)<\/h1>/.exec(html)?.[1]);
      expect(level).toBeGreaterThanOrEqual(lastLevel);
      lastLevel = level;
      expect(await activeCount()).toBeLessThanOrEqual(3);
    }
    // Only finished full-game levels ever gave XP, once each.
    expect(await number("SELECT count(*) AS n FROM xp_events WHERE node_id IN (SELECT id FROM nodes WHERE state <> 'done')")).toBe(0);
    expect(await number("SELECT count(*) AS n FROM (SELECT node_id FROM xp_events GROUP BY node_id HAVING count(*) > 1)")).toBe(0);
  });
});

describe("data never earns XP by itself", () => {
  it("check-ins move a target but write no XP event, and finishing gives the node's XP whatever the count", async () => {
    const [walk] = await addBranch("physical-health", "Get moving", [
      { title: "Walk often", target: { trackerLabel: "Walked", kind: "total", count: 2 }, xp: 40 },
    ]);
    if (walk === undefined) throw new Error("no level");
    await move("start", walk);
    await startedOn(walk, addDays(today(), -6));
    const xpBefore = await xpTotal();
    for (let d = 0; d < 5; d += 1) await checkIn("Walked", addDays(today(), -d));

    const { html } = await get("/");
    expect(await xpTotal()).toBe(xpBefore);
    // A total past its count shows as met, not as "5 of 2".
    const text = textOf(card(section(html, "Active"), "Walk often"));
    expect(text).toContain("Walked: 2 of 2");
    expect(text).toContain("Target reached");
    expect(await stateOf(walk)).toBe("active");

    await move("finish", walk);
    expect(await xpTotal()).toBe(xpBefore + 40);
  });
});

describe("the home screen", () => {
  it("shows the level and the XP to the next one from the XP events, and links to All areas", async () => {
    // Earlier tests in this file gave XP, so the expected level comes from the total.
    const { html } = await get("/");
    const { level, xp, nextLevelAt } = levelProgress(await xpTotal());
    expect(html).toContain(`<h1>Level ${String(level)}</h1>`);
    expect(html).toContain(`<p class="xp">${String(xp)} of ${String(nextLevelAt)} XP to level ${String(level + 1)}</p>`);
    expect(html).toMatch(/<a [^>]*href="\/areas"[^>]*>All areas<\/a>/);
  });

  it("says the target is reached when it is, and leaves finishing to Rob", async () => {
    const [id] = await addBranch("physical-health", "Get moving", [
      { title: "Walk three times", target: { trackerLabel: "Walked three", kind: "rolling", count: 3, windowDays: 7 } },
    ]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    await startedOn(id, addDays(today(), -6));
    for (const d of [0, 2, 4, 6]) await checkIn("Walked three", addDays(today(), -d));
    // Outside the 7-day window: doesn't count.
    await checkIn("Walked three", addDays(today(), -7));

    const text = textOf(card(section((await get("/")).html, "Active"), "Walk three times"));
    expect(text).toContain("Walked three: 4 of the last 7 days");
    expect(text).toContain("Target reached");
    expect(await stateOf(id)).toBe("active");
  });

  it("no streaks: a gap resets nothing, and the screen says nothing about it", async () => {
    const [id] = await addBranch("physical-health", "Get moving", [
      { title: "Stretch six times", target: { trackerLabel: "Stretched", kind: "total", count: 6 } },
    ]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    await startedOn(id, addDays(today(), -20));
    for (const d of [20, 19, 3, 0]) await checkIn("Stretched", addDays(today(), -d));

    const { html } = await get("/");
    expect(textOf(card(section(html, "Active"), "Stretch six times"))).toContain("Stretched: 4 of 6");
    const lower = textOf(html).toLowerCase();
    for (const word of bannedEverywhere) expect(lower).not.toContain(word);
  });

  it("a node with no target says how long ago it was started", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    expect(textOf(card((await get("/")).html, "Inbox to zero once"))).toContain("Started today");
    await startedOn(id, addDays(today(), -1));
    expect(textOf(card((await get("/")).html, "Inbox to zero once"))).toContain("Started yesterday");
    await startedOn(id, addDays(today(), -12));
    expect(textOf(card((await get("/")).html, "Inbox to zero once"))).toContain("Started 12 days ago");
  });

  it("counts Started from the first start: shelving and starting again never resets it", async () => {
    const [id] = await addBranch("work", "Inbox", [{ title: "Inbox to zero twice" }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    await startedOn(id, addDays(today(), -12));
    await move("shelve", id);
    await move("start", id);
    expect(textOf(card(section((await get("/")).html, "Active"), "Inbox to zero twice"))).toContain("Started 12 days ago");
  });

  it("counts a check-in just after midnight in Detroit for the new day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:59 on January 4 in Detroit (EST, UTC-5).
    vi.setSystemTime(new Date("2027-01-05T04:59:00Z"));
    const [id] = await addBranch("physical-health", "Get moving", [
      { title: "Walk every day", target: { trackerLabel: "Walked daily", kind: "rolling", count: 1, windowDays: 1 } },
    ]);
    const [plain] = await addBranch("work", "Inbox", [{ title: "Inbox to zero by midnight" }]);
    if (id === undefined || plain === undefined) throw new Error("no level");
    await move("start", id);
    await move("start", plain);
    await checkIn("Walked daily", "2027-01-04");
    let html = (await get("/")).html;
    expect(textOf(card(html, "Walk every day"))).toContain("Walked daily: 1 of the last 1 day");
    expect(textOf(card(html, "Inbox to zero by midnight"))).toContain("Started today");

    // 00:01 on January 5: yesterday's check-in has left a 1-day window.
    vi.setSystemTime(new Date("2027-01-05T05:01:00Z"));
    html = (await get("/")).html;
    expect(textOf(card(html, "Walk every day"))).toContain("Walked daily: 0 of the last 1 day");
    expect(textOf(card(html, "Inbox to zero by midnight"))).toContain("Started yesterday");
  });

  it("effort areas are never scored: an active effort or undecided node shows its effort in words, with no XP, number that grades or bar", async () => {
    const [pray] = await addBranch("faith-and-spirituality", "Quiet time", [
      { title: "Ten quiet minutes", finish: "Sat quietly 5 of the last 7 days", target: { trackerLabel: "Sat quietly", kind: "rolling", count: 5, windowDays: 7 } },
    ]);
    const [paint] = await addBranch("hobbies", "Paint", [{ title: "Paint one small canvas" }]);
    if (pray === undefined || paint === undefined) throw new Error("no levels");
    await move("start", pray);
    await move("start", paint);
    await checkIn("Sat quietly", today());

    const { html } = await get("/");
    const quiet = card(section(html, "Active"), "Ten quiet minutes");
    expect(textOf(quiet)).toContain("Sat quietly: 1 of the last 7 days");
    expectUnscored(quiet);
    const hobby = card(section(html, "Active"), "Paint one small canvas");
    expect(textOf(hobby)).toContain("Started today");
    expectUnscored(hobby);
  });

  it("shows full-game XP on full-game cards only", async () => {
    const [full] = await addBranch("money", "Save", [{ title: "Save the first 100", xp: 80 }]);
    const [effort] = await addBranch("children", "Read", [{ title: "Read one book together" }]);
    if (full === undefined || effort === undefined) throw new Error("no levels");
    await move("start", full);
    const { html } = await get("/");
    expect(textOf(card(section(html, "Active"), "Save the first 100"))).toContain("+80 XP");
    expectUnscored(card(section(html, "Available"), "Read one book together"));
  });

  it("groups available levels by area, in the areas' order, and lists only available and shelved ones", async () => {
    await addBranch("marriage", "Dates", [{ title: "Plan a date night" }, { title: "Locked level two" }]);
    await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    await addBranch("physical-health", "Get moving", [{ title: "Walk once" }]);
    const available = section((await get("/")).html, "Available");
    const order = ["Work", "Physical health", "Marriage"].map((name) => available.indexOf(`>${name}</h3>`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(available.indexOf("Inbox to zero once")).toBeGreaterThan(order[0] ?? -1);
    expect(available.indexOf("Plan a date night")).toBeGreaterThan(order[2] ?? -1);
    expect(available).not.toContain("Locked level two");
  });

  it("long titles are kept whole", async () => {
    const long =
      "Walk twenty minutes after dinner around the block with the dog, rain or shine, and write one line about it in the notebook by the door before bed";
    const [id] = await addBranch("home", "A very long branch name that goes on and on past the edge of a phone screen", [{ title: long }]);
    if (id === undefined) throw new Error("no level");
    await move("start", id);
    expect(card((await get("/")).html, long)).toContain(long);
  });

  it("when nothing is active or available but branches exist, says so and links to add a branch", async () => {
    await addBranch("work", "Inbox", [{ title: "Inbox to zero once" }]);
    await clearPlay();
    const { html } = await get("/");
    expect(hasSection(html, "Active")).toBe(false);
    expect(hasSection(html, "Available")).toBe(false);
    expect(html).toContain("<p>Nothing to start right now.</p>");
    expect(html).toMatch(/<a [^>]*href="\/areas"[^>]*>Add a branch<\/a>/);
  });
});
