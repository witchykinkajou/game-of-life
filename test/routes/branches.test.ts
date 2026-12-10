import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/index";

type Level = Partial<Record<"title" | "finish" | "tracker" | "count" | "kind" | "window" | "reward" | "xp", string>>;

// The posted form, the way the browser sends it: one set of fields per row.
function form(branch: Record<string, string>, levels: Level[], rows = Math.max(levels.length, 3)): URLSearchParams {
  const body = new URLSearchParams({ rows: String(rows), ...branch });
  levels.forEach((level, i) => {
    for (const [key, value] of Object.entries(level)) body.set(`${key}-${String(i)}`, value);
  });
  return body;
}

// Hono escapes apostrophes in text; the tests read them back as typed.
function unescape(html: string): string {
  return html.replaceAll("&#39;", "'");
}

async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await app.request(path, {}, env);
  return { status: res.status, html: unescape(await res.text()) };
}

async function post(path: string, body: URLSearchParams): Promise<Response> {
  return app.request(path, { method: "POST", body }, env);
}

async function count(sql: string): Promise<number> {
  const n = await env.DB.prepare(sql).first("n");
  if (typeof n !== "number") throw new Error("no count");
  return n;
}

// Visible text, tags removed, lowercased.
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, " ").toLowerCase();
}

const runLevels: Level[] = [
  { title: "Walk 20 minutes", finish: "Walked 20 minutes, 3 of the last 7 days", tracker: "Walked 20 minutes", count: "3", kind: "rolling", window: "7", xp: "20" },
  { title: "Run a mile", finish: "Ran a mile without stopping", kind: "rolling", xp: "40" },
  { title: "Run 3K", finish: "Ran 3K without stopping", tracker: "Ran today", count: "6", kind: "total", xp: "80" },
  { title: "Run a 5K", finish: "Ran 5K without stopping", kind: "rolling", reward: "New running shoes", xp: "150" },
];

const bannedEverywhere = ["streak", "missed", "failed", "behind", "overdue", "penalty"];
const bannedInEffortAreas = ["xp", "points", "score", "grade", "rank", "percent", "level-up"];

async function saveRun(): Promise<string> {
  const res = await post("/areas/physical-health/branches", form({ name: "Run a 5K", goal: "Run a 5K without stopping" }, runLevels));
  expect(res.status).toBe(303);
  const location = res.headers.get("location");
  if (location === null) throw new Error("no redirect");
  return location;
}

describe("GET /areas/:slug/branches/new", () => {
  it("shows the add-branch form for a full-game area with 3 level rows and XP hints", async () => {
    const { status, html } = await get("/areas/physical-health/branches/new");
    expect(status).toBe(200);
    expect(html).toContain("<h1>Add a branch</h1>");
    expect(html).toContain("Physical health");
    expect(html).toMatch(/<form [^>]*method="post"[^>]*action="\/areas\/physical-health\/branches"/);
    expect(html.match(/<fieldset class="level"/g)).toHaveLength(3);
    for (const i of [0, 1, 2]) expect(html).toContain(`name="xp-${String(i)}"`);
    expect(html).toContain("Suggested: 20 for a one-week step, 40 for two weeks, 80 for four weeks, 150 for the goal.");
    expect(html).toContain('name="rows" value="3"');
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
  });

  it("renders with no tracker choices on a new database", async () => {
    const { html } = await get("/areas/physical-health/branches/new");
    expect(html).toContain('<datalist id="trackers"></datalist>');
  });

  it("lists existing trackers to pick from", async () => {
    await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES ('read-a-book', 'Read a book', '2027-01-01T00:00:00Z')").run();
    const { html } = await get("/areas/physical-health/branches/new");
    expect(html).toMatch(/<datalist id="trackers">.*<option value="Read a book">/s);
  });

  it("shows the not-found page for an unknown area", async () => {
    const { status, html } = await get("/areas/nowhere/branches/new");
    expect(status).toBe(404);
    expect(html).toContain("That page doesn't exist.");
    expect(html).toMatch(/<a [^>]*href="\/"/);
  });
});

describe("effort areas are never scored: the add-branch form in an effort area shows no XP", () => {
  for (const slug of ["faith-and-spirituality", "hobbies"]) {
    it(`has no XP field or scoring word for ${slug}`, async () => {
      const { status, html } = await get(`/areas/${slug}/branches/new`);
      expect(status).toBe(200);
      expect(html).not.toMatch(/name="xp-/);
      for (const word of bannedInEffortAreas) expect(textOf(html)).not.toMatch(new RegExp(`\\b${word}\\b`));
    });
  }
});

describe("Add a level", () => {
  it("shows one more row and keeps what was typed, without saving", async () => {
    const before = await count("SELECT count(*) AS n FROM branches");
    const body = form({ name: "Run a 5K", intent: "add-level" }, [{ title: "Walk 20 minutes" }], 3);
    const res = await post("/areas/physical-health/branches", body);
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html.match(/<fieldset class="level"/g)).toHaveLength(4);
    expect(html).toContain('name="rows" value="4"');
    expect(html).toContain('value="Run a 5K"');
    expect(html).toContain('value="Walk 20 minutes"');
    expect(await count("SELECT count(*) AS n FROM branches")).toBe(before);
  });

  it("stops at 20 rows", async () => {
    const res = await post("/areas/physical-health/branches", form({ name: "Long", intent: "add-level" }, [], 20));
    const html = await res.text();
    expect(html.match(/<fieldset class="level"/g)).toHaveLength(20);
    expect(html).not.toContain('value="add-level"');
  });
});

describe("POST /areas/:slug/branches", () => {
  it("saves a full-game branch with 4 levels and lands on its page", async () => {
    const location = await saveRun();
    expect(location).toMatch(/^\/branches\/\d+$/);
    const id = Number(location.split("/").pop());
    const { results } = await env.DB.prepare(
      "SELECT n.position, n.title, n.state, n.xp, n.target_kind, n.target_count, n.target_window_days, n.reward, t.label FROM nodes n LEFT JOIN trackers t ON t.id = n.target_tracker_id WHERE n.branch_id = ? ORDER BY n.position",
    )
      .bind(id)
      .all();
    expect(results).toEqual([
      { position: 1, title: "Walk 20 minutes", state: "available", xp: 20, target_kind: "rolling", target_count: 3, target_window_days: 7, reward: null, label: "Walked 20 minutes" },
      { position: 2, title: "Run a mile", state: "locked", xp: 40, target_kind: null, target_count: null, target_window_days: null, reward: null, label: null },
      { position: 3, title: "Run 3K", state: "locked", xp: 80, target_kind: "total", target_count: 6, target_window_days: null, reward: null, label: "Ran today" },
      { position: 4, title: "Run a 5K", state: "locked", xp: 150, target_kind: null, target_count: null, target_window_days: null, reward: "New running shoes", label: null },
    ]);
  });

  it("saves the branch's goal, reward and deadline, and leaves blank ones null", async () => {
    const body = form({ name: "Fix the fence", goal: "", reward: "A new hammer", deadline: "2027-03-01" }, [
      { title: "Buy the boards", finish: "Boards in the garage", xp: "20" },
    ]);
    const res = await post("/areas/home/branches", body);
    const id = Number(res.headers.get("location")?.split("/").pop());
    const row = await env.DB.prepare("SELECT name, goal, reward, deadline FROM branches WHERE id = ?").bind(id).first();
    expect(row).toEqual({ name: "Fix the fence", goal: null, reward: "A new hammer", deadline: "2027-03-01" });
  });

  it("creates a new tracker once even if two levels name it, whatever the case", async () => {
    const before = await count("SELECT count(*) AS n FROM trackers WHERE slug = 'stretched'");
    expect(before).toBe(0);
    await post(
      "/areas/physical-health/branches",
      form({ name: "Stretch" }, [
        { title: "Stretch a week", finish: "Stretched 5 of 7 days", tracker: "Stretched", count: "5", kind: "rolling", window: "7", xp: "20" },
        { title: "Stretch a month", finish: "Stretched 20 times", tracker: "stretched", count: "20", kind: "total", xp: "80" },
      ]),
    );
    expect(await count("SELECT count(*) AS n FROM trackers WHERE slug = 'stretched'")).toBe(1);
    expect(await env.DB.prepare("SELECT label FROM trackers WHERE slug = 'stretched'").first("label")).toBe("Stretched");
  });

  it("reuses an existing tracker instead of making another", async () => {
    await saveRun();
    const before = await count("SELECT count(*) AS n FROM trackers");
    await saveRun();
    expect(await count("SELECT count(*) AS n FROM trackers")).toBe(before);
  });

  it("ignores empty rows, trailing or not, and closes up the positions", async () => {
    const body = form({ name: "Gaps" }, [{}, { title: "First", finish: "Done", xp: "20", kind: "rolling" }, {}, { title: "Second", finish: "Done", xp: "40" }, {}], 5);
    const res = await post("/areas/work/branches", body);
    const id = Number(res.headers.get("location")?.split("/").pop());
    const { results } = await env.DB.prepare("SELECT position, title, state FROM nodes WHERE branch_id = ? ORDER BY position").bind(id).all();
    expect(results).toEqual([
      { position: 1, title: "First", state: "available" },
      { position: 2, title: "Second", state: "locked" },
    ]);
  });

  it("shows the not-found page for an unknown area", async () => {
    const res = await post("/areas/nowhere/branches", form({ name: "X" }, [{ title: "A", finish: "B" }]));
    expect(res.status).toBe(404);
  });
});

describe("at most 3 active nodes: adding a branch never makes a node active", () => {
  it("leaves no node active after saving branches, however many", async () => {
    for (let i = 0; i < 4; i += 1) await saveRun();
    expect(await count("SELECT count(*) AS n FROM nodes WHERE state = 'active'")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM nodes WHERE state = 'available' AND position = 1")).toBeGreaterThanOrEqual(4);
    expect(await count("SELECT count(*) AS n FROM nodes WHERE state = 'available' AND position > 1")).toBe(0);
  });
});

describe("effort areas are never scored: an effort branch stores no XP", () => {
  for (const slug of ["faith-and-spirituality", "hobbies"]) {
    it(`stores XP as null in ${slug} even if a number is posted, and its page shows none`, async () => {
      const body = form({ name: "Ten quiet minutes" }, [
        { title: "Ten quiet minutes", finish: "5 of the last 7 days", tracker: "Sat quietly", count: "5", kind: "rolling", window: "7", xp: "40" },
        { title: "A reading plan", finish: "Finished a 30-day plan", xp: "80" },
      ]);
      const res = await post(`/areas/${slug}/branches`, body);
      expect(res.status).toBe(303);
      const location = res.headers.get("location") ?? "";
      const id = Number(location.split("/").pop());
      expect(await count(`SELECT count(*) AS n FROM nodes WHERE branch_id = ${String(id)} AND xp IS NOT NULL`)).toBe(0);
      const { html } = await get(location);
      expect(html).toContain("Ten quiet minutes");
      expect(html).toContain("Sat quietly: 5 of the last 7 days");
      for (const word of bannedInEffortAreas) expect(textOf(html)).not.toMatch(new RegExp(`\\b${word}\\b`));
    });

    it(`shows no XP when the ${slug} form comes back with a new row or a mistake`, async () => {
      const added = await post(`/areas/${slug}/branches`, form({ name: "Quiet", intent: "add-level" }, [{ title: "One", xp: "40" }]));
      const refused = await post(`/areas/${slug}/branches`, form({ name: "" }, [{ title: "One", xp: "40" }]));
      expect(refused.status).toBe(422);
      for (const html of [await added.text(), await refused.text()]) {
        expect(html).not.toMatch(/name="xp-/);
        for (const word of bannedInEffortAreas) expect(textOf(html)).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    });
  }

  it("doesn't ask for XP in an effort area", async () => {
    const res = await post("/areas/marriage/branches", form({ name: "Date nights" }, [{ title: "Plan one", finish: "One planned" }]));
    expect(res.status).toBe(303);
  });
});

describe("validation", () => {
  let branchesBefore = 0;
  beforeEach(async () => {
    branchesBefore = await count("SELECT count(*) AS n FROM branches");
  });

  async function refused(slug: string, body: URLSearchParams): Promise<string> {
    const res = await post(`/areas/${slug}/branches`, body);
    expect(res.status).toBe(422);
    expect(await count("SELECT count(*) AS n FROM branches")).toBe(branchesBefore);
    const html = unescape(await res.text());
    expect(html).toContain("Check the fields marked below.");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
    return html;
  }

  // The message sits right after the field it's about, tied to it by aria-describedby.
  function expectError(html: string, field: string, message: string): void {
    const input = new RegExp(`name="${field}"[^>]*aria-invalid="true"[^>]*aria-describedby="(?:[^"]* )?error-${field}"`);
    expect(html).toMatch(input);
    expect(html).toContain(`<p class="error" id="error-${field}">${message}</p>`);
  }

  const ok: Level = { title: "Walk", finish: "Walked", xp: "20", kind: "rolling" };

  it("needs a branch name", async () => {
    const html = await refused("physical-health", form({ name: "  " }, [ok]));
    expectError(html, "name", "Give the branch a name.");
  });

  it("needs at least one level", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, []));
    expect(html).toContain('<p class="error" id="error-levels">Add at least one level.</p>');
  });

  it("needs a title and a finish line on each level", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, [{ finish: "Walked", xp: "20" }, { title: "Run", xp: "20" }]));
    expectError(html, "title-0", "Give this level a title.");
    expectError(html, "finish-1", "Write this level's finish line.");
  });

  it("needs a count of 1 or more, a whole number", async () => {
    for (const value of ["", "0", "2.5", "-3", "three"]) {
      const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "Walked", count: value, window: "7" }]));
      expectError(html, "count-0", "A target needs a whole number of days, 1 or more.");
    }
  });

  it("needs a window of 1 to 28 days", async () => {
    for (const value of ["0", "29", ""]) {
      const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "Walked", count: "1", window: value }]));
      expectError(html, "window-0", "A window is 1 to 28 days.");
    }
  });

  it("refuses a count bigger than its window", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "Walked", count: "8", window: "7" }]));
    expectError(html, "count-0", "A target can't ask for more days than its window has.");
  });

  it("needs a tracker when a count is given", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, count: "3", window: "7" }]));
    expectError(html, "tracker-0", "Name the tracker this level counts.");
  });

  it("needs a letter or digit in a tracker name", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "!!!", count: "3", window: "7" }]));
    expectError(html, "tracker-0", "Use a letter or a number in the tracker name.");
  });

  it("needs XP of 1 or more on every level in a full-game area", async () => {
    for (const value of ["", "0", "12.5"]) {
      const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, xp: value }]));
      expectError(html, "xp-0", "XP is a whole number, 1 or more.");
    }
  });

  it("refuses numbers too big to be safe", async () => {
    const huge = "12345678901234567890";
    let html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "Walked", count: huge, kind: "total" }]));
    expectError(html, "count-0", "A target needs a whole number of days, 1 or more.");
    html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, xp: huge }]));
    expectError(html, "xp-0", "XP is a whole number, 1 or more.");
  });

  it("refuses a target kind that isn't rolling or total", async () => {
    const html = await refused("physical-health", form({ name: "Run" }, [{ ...ok, tracker: "Walked", count: "3", kind: "streak" }]));
    expectError(html, "kind-0", "Pick how this target counts.");
  });

  it("needs a real date for a deadline", async () => {
    const html = await refused("physical-health", form({ name: "Run", deadline: "2027-02-30" }, [ok]));
    expectError(html, "deadline", "Pick a date, or leave it blank.");
  });

  it("keeps what was typed when it refuses", async () => {
    const html = await refused("physical-health", form({ name: "", goal: "Run a 5K" }, [{ ...ok, title: "Walk 20 minutes", tracker: "Walked" }]));
    expect(html).toContain('value="Run a 5K"');
    expect(html).toContain('value="Walk 20 minutes"');
    expect(html).toContain('value="Walked"');
  });
});

describe("GET /branches/:id", () => {
  it("shows the levels in order with their states, targets and XP", async () => {
    const { status, html } = await get(await saveRun());
    expect(status).toBe(200);
    expect(html).toContain("<h1>Run a 5K</h1>");
    expect(html).toContain("Physical health");
    expect(html).toMatch(/Walk 20 minutes.*Available.*Run a mile.*Locked.*Run 3K.*Locked.*Run a 5K.*Locked/s);
    expect(html).toContain("Walked 20 minutes: 3 of the last 7 days");
    expect(html).toContain("Ran today: 6 in total");
    expect(html).toContain("+20 XP");
    expect(html).toContain("+150 XP");
    expect(html).toContain("New running shoes");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
  });

  it("uses none of ui.md's banned words", async () => {
    const { html } = await get(await saveRun());
    for (const word of bannedEverywhere) expect(textOf(html)).not.toContain(word);
  });

  it("shows the not-found page for an unknown branch", async () => {
    expect((await get("/branches/999999")).status).toBe(404);
    expect((await get("/branches/abc")).status).toBe(404);
    expect((await get("/branches/1.5")).status).toBe(404);
    expect((await get("/branches/12345678901234567890")).status).toBe(404);
  });
});

describe("the add-branch form", () => {
  it("uses none of ui.md's banned words", async () => {
    const { html } = await get("/areas/physical-health/branches/new");
    for (const word of bannedEverywhere) expect(textOf(html)).not.toContain(word);
  });
});

describe("GET /areas", () => {
  it("links each area to its add-branch form", async () => {
    const { html } = await get("/areas");
    expect(html).toContain('<a href="/areas/physical-health/branches/new">Physical health</a>');
    expect(html).toContain('<a href="/areas/faith-and-spirituality/branches/new">Faith and spirituality</a>');
  });
});
