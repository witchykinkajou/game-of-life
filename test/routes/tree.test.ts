import { beforeAll, describe, expect, it } from "vitest";
import { signedIn } from "../helpers/request";
import { addBranch, addQuiet, addRun, addSongs, addStretch, addTidy } from "../tree-fixtures";

async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await signedIn(path);
  return { status: res.status, html: (await res.text()).replaceAll("&#39;", "'") };
}

// Visible text, tags removed, lowercased.
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, " ").toLowerCase();
}

// The markup of one <li> on /tree, found by the area's slug.
function areaItem(html: string, slug: string): string {
  const start = html.indexOf(`href="/areas/${slug}">`);
  if (start === -1) throw new Error(`no area ${slug}`);
  return html.slice(start, html.indexOf("</li>", start));
}

// The markup of one <section> on /tree, found by its heading.
function group(html: string, heading: string): string {
  const start = html.indexOf(`>${heading}</h2>`);
  if (start === -1) throw new Error(`no group ${heading}`);
  return html.slice(start, html.indexOf("</section>", start));
}

// The markup of one branch's <section> on an area page, found by its name.
function branchSection(html: string, name: string): string {
  const start = html.indexOf(`>${name}</a></h2>`);
  if (start === -1) throw new Error(`no branch ${name}`);
  return html.slice(start, html.indexOf("</section>", start));
}

// Level cards in page order, each read from inside its own <li>: [state class, title].
function levelCards(markup: string): [string, string][] {
  return cards(markup).map(([state, , title]) => [state, title]);
}

// [state class, state word, title] for each card, never reading past its </li>.
function cards(markup: string): [string, string, string][] {
  return [...markup.matchAll(/<li class="level-card state-(\w+)">((?:(?!<\/li>).)*?)<\/li>/gs)].map((m) => {
    const body = m[2] ?? "";
    return [m[1] ?? "", /<span class="state">(.*?)<\/span>/.exec(body)?.[1] ?? "", /<h3>(.*?)<\/h3>/.exec(body)?.[1] ?? ""];
  });
}

const bannedEverywhere = ["streak", "missed", "failed", "behind", "overdue", "penalty"];
const bannedInEffortAreas = ["xp", "points", "score", "grade", "rank", "percent", "level-up"];

function expectUnscored(markup: string): void {
  const text = textOf(markup);
  for (const word of bannedInEffortAreas) expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
  expect(text).not.toContain("%");
  expect(markup.toLowerCase()).not.toContain("<progress");
  expect(markup.toLowerCase()).not.toContain("progressbar");
  expect(markup.toLowerCase()).not.toContain("<meter");
}

const long =
  "Walk twenty minutes after dinner around the block with the dog, rain or shine, and write one line about it in the notebook by the door";

beforeAll(async () => {
  await addRun();
  await addStretch();
  await addTidy();
  await addQuiet();
  await addSongs();
  await addBranch("money", { name: long }, [{ title: long, finishLine: "Done for two weeks", xp: 40, state: "active" }]);
});

describe("GET /tree with branches", () => {
  it("gives each area its branch count", async () => {
    const { html } = await get("/tree");
    expect(areaItem(html, "physical-health")).toContain("2 branches");
    expect(areaItem(html, "home")).toContain("1 branch<");
    expect(areaItem(html, "faith-and-spirituality")).toContain("1 branch<");
    expect(areaItem(html, "hobbies")).toContain("1 branch<");
  });

  it("names each area's active nodes, and only active ones", async () => {
    const { html } = await get("/tree");
    expect(areaItem(html, "physical-health")).toContain("Active: Run a mile");
    expect(areaItem(html, "faith-and-spirituality")).toContain("Active: Ten quiet minutes");
    expect(areaItem(html, "money")).toContain(`Active: ${long}`);
    expect(html.match(/Active: /g)).toHaveLength(3);
    expect(areaItem(html, "home")).not.toContain("Active:");
    expect(areaItem(html, "hobbies")).not.toContain("Active:");
  });

  it("keeps the empty line for areas with nothing yet, and only for them", async () => {
    const { html } = await get("/tree");
    expect(areaItem(html, "work")).toContain("No branches yet.");
    expect(areaItem(html, "marriage")).toContain("No branches yet.");
    expect(areaItem(html, "physical-health")).not.toContain("No branches yet.");
    expect(html.match(/No branches yet\./g)).toHaveLength(7);
  });

  it("effort areas are never scored: the Effort only and Not decided yet groups show no XP, score, percent or bar", async () => {
    const { html } = await get("/tree");
    expectUnscored(group(html, "Effort only"));
    expectUnscored(group(html, "Not decided yet"));
  });

  it("no streaks: the tree uses none of ui.md's banned words", async () => {
    const text = textOf((await get("/tree")).html);
    for (const word of bannedEverywhere) expect(text).not.toContain(word);
  });
});

describe("GET /areas/:slug for a full-game area", () => {
  it("lists the area's branches in the order they were added, and no other area's", async () => {
    const { status, html } = await get("/areas/physical-health");
    expect(status).toBe(200);
    expect(html.indexOf(">Run a 5K</a></h2>")).toBeGreaterThan(-1);
    expect(html.indexOf(">Run a 5K</a></h2>")).toBeLessThan(html.indexOf(">Stretch</a></h2>"));
    expect(html).not.toContain("Tidy the garage");
    expect(html).not.toContain("No branches yet.");
  });

  it("shows a branch's goal, reward and deadline when set", async () => {
    const run = branchSection((await get("/areas/physical-health")).html, "Run a 5K");
    expect(run).toContain("Goal: Run a 5K without stopping");
    expect(run).toContain("Reward: New running shoes");
    expect(run).toContain("Deadline: March 31, 2027");
  });

  it("leaves out the goal, reward and deadline lines when they're blank", async () => {
    const stretch = branchSection((await get("/areas/physical-health")).html, "Stretch");
    expect(stretch).not.toContain("Goal:");
    expect(stretch).not.toContain("Reward:");
    expect(stretch).not.toContain("Deadline:");
  });

  it("shows a 4-level branch's levels in order, each with its state, finish line, target, reward and XP", async () => {
    const run = branchSection((await get("/areas/physical-health")).html, "Run a 5K");
    expect(levelCards(run)).toEqual([
      ["done", "Walk 20 minutes"],
      ["active", "Run a mile"],
      ["locked", "Run 3K"],
      ["locked", "Run a 5K"],
    ]);
    expect(run).toContain("<p>Walked 20 minutes, 3 of the last 7 days</p>");
    expect(run).toContain("Target: Walked 20 minutes, 3 of the last 7 days");
    expect(run).toContain("Target: Ran today, 6 in total");
    expect(run).toMatch(/Ran 5K without stopping.*\+150 XP.*Reward: New running shoes/s);
    expect(run.match(/\+\d+ XP/g)).toEqual(["+20 XP", "+40 XP", "+80 XP", "+150 XP"]);
  });

  it("states render for each of the five, in words, not colour alone", async () => {
    const all = cards((await get("/areas/physical-health")).html + (await get("/areas/home")).html);
    const words: Record<string, string> = { locked: "Locked", available: "Available", active: "Active", shelved: "Shelved", done: "Done" };
    for (const [state, word] of all) expect(word).toBe(words[state]);
    expect(new Set(all.map(([state]) => state))).toEqual(new Set(Object.keys(words)));
  });

  it("shows no XP line for a full-game level with no XP", async () => {
    const stretch = branchSection((await get("/areas/physical-health")).html, "Stretch");
    expect(stretch.match(/\+\d+ XP/g)).toEqual(["+20 XP", "+40 XP"]);
    expect(stretch).not.toContain("+ XP");
    expect(stretch).toContain("<h3>Hold a plank</h3>");
  });

  it("offers Add a branch, linking to the area's add-branch form", async () => {
    const { html } = await get("/areas/physical-health");
    expect(html).toMatch(/<a [^>]*href="\/areas\/physical-health\/branches\/new"[^>]*>Add a branch<\/a>/);
  });
});

describe("effort areas are never scored: an area page in an effort or undecided area shows no XP for any level", () => {
  for (const [slug, name] of [
    ["faith-and-spirituality", "Ten quiet minutes"],
    ["hobbies", "Learn guitar"],
  ] as const) {
    it(`shows ${slug}'s levels with no XP, score, percent or bar, even with XP stored`, async () => {
      const { status, html } = await get(`/areas/${slug}`);
      expect(status).toBe(200);
      expect(html).toContain(`>${name}</a></h2>`);
      expect(levelCards(html)).toHaveLength(2);
      expect(html).not.toMatch(/\+\d+/);
      expectUnscored(html);
    });
  }

  it("still shows the target, goal and reward in words", async () => {
    const faith = (await get("/areas/faith-and-spirituality")).html;
    expect(faith).toContain("Target: Sat quietly, 5 of the last 7 days");
    expect(faith).toContain("Goal: A quiet start to the day");
    expect((await get("/areas/hobbies")).html).toContain("Reward: A new set of strings");
  });
});

describe("area pages and long names", () => {
  it("no streaks: area pages use none of ui.md's banned words", async () => {
    for (const slug of ["physical-health", "faith-and-spirituality", "hobbies", "money"]) {
      const text = textOf((await get(`/areas/${slug}`)).html);
      for (const word of bannedEverywhere) expect(text).not.toContain(word);
    }
  });

  it("links each branch name to its branch page", async () => {
    const { html } = await get("/areas/physical-health");
    expect(html).toMatch(/<h2 id="branch-(\d+)"><a class="branch-link" href="\/branches\/\1">Run a 5K<\/a><\/h2>/);
  });

  it("shows a long branch name and level title whole", async () => {
    const { html } = await get("/areas/money");
    expect(html).toContain(`>${long}</a></h2>`);
    expect(html).toContain(`<h3>${long}</h3>`);
  });

  it("shows a name typed with markup as text", async () => {
    await addBranch("work", { name: "<b>Bold</b> plans" }, [{ title: "Plan <i>one</i> week", finishLine: "Planned", xp: 20, state: "available" }]);
    const { html } = await get("/areas/work");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt; plans");
    expect(html).not.toContain("<b>Bold</b>");
    expect((await get("/tree")).html).not.toContain("<b>");
  });
});
