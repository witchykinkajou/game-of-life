import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { signedIn } from "../helpers/request";

// The Data rules page (B-164): list, add and delete. Rule text travels only in
// a form body; a rule is deleted by its id (privacy.md § Access).

const now = new Date("2027-01-04T15:00:00Z").toISOString();

async function tracker(slug: string, label: string): Promise<number> {
  await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?) ON CONFLICT (slug) DO NOTHING").bind(slug, label, now).run();
  const id = await env.DB.prepare("SELECT id FROM trackers WHERE slug = ?").bind(slug).first("id");
  if (typeof id !== "number") throw new Error("no tracker");
  return id;
}

async function page(path = "/data-rules"): Promise<{ status: number; html: string }> {
  const res = await signedIn(path);
  return { status: res.status, html: (await res.text()).replaceAll("&#39;", "'").replaceAll("&quot;", '"') };
}

async function postForm(path: string, form: Record<string, string> = {}): Promise<Response> {
  return signedIn(path, { method: "POST", body: new URLSearchParams(form), headers: { "content-type": "application/x-www-form-urlencoded" } });
}

async function rules(): Promise<{ id: number; source: string; match: string; min_minutes: number | null; tracker_id: number }[]> {
  const { results } = await env.DB.prepare("SELECT id, source, match, min_minutes, tracker_id FROM data_rules ORDER BY id").all();
  return results.map((row) => {
    const { id, source, match, min_minutes, tracker_id } = row;
    if (typeof id !== "number" || typeof source !== "string" || typeof match !== "string" || typeof tracker_id !== "number") throw new Error("bad row");
    if (min_minutes !== null && typeof min_minutes !== "number") throw new Error("bad row");
    return { id, source, match, min_minutes, tracker_id };
  });
}

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM data_rules").run();
});

describe("GET /data-rules", () => {
  it("with no trackers, says to add one first and shows no form", async () => {
    const { status, html } = await page();
    expect(status).toBe(200);
    expect(html).toContain("<h1>Data rules</h1>");
    expect(html).toContain("No rules yet.");
    expect(html).toContain("A rule checks in a tracker, and there are none yet.");
    expect(html).toContain('href="/areas"');
    expect(html).not.toContain('action="/data-rules"');
    expect(html).toContain('href="/"');
  });

  it("lists each rule in words with its tracker, and offers every tracker in the form", async () => {
    const gym = await tracker("went-to-the-gym", "Went to the gym");
    const ran = await tracker("ran", "Ran");
    await postForm("/data-rules", { source: "calendar", match: "Gym", minutes: "30", tracker: String(gym) });
    await postForm("/data-rules", { source: "strava", match: "Run", minutes: "", tracker: String(ran) });
    const { html } = await page();
    expect(html).not.toContain("No rules yet.");
    expect(html).toContain('Calendar: an event with "Gym" in its title, 30 minutes or longer');
    expect(html).toContain("Checks in: Went to the gym");
    expect(html).toContain('Strava: a workout of type "Run"');
    expect(html).toContain("Checks in: Ran");
    expect(html).toContain(`<option value="${String(gym)}">Went to the gym</option>`);
    expect(html).toContain(`<option value="${String(ran)}">Ran</option>`);
    for (const rule of await rules()) expect(html).toContain(`action="/data-rules/${String(rule.id)}/delete"`);
  });

  it("is linked from the Tree page", async () => {
    const { html } = await page("/tree");
    expect(html).toContain('href="/data-rules"');
  });
});

describe("POST /data-rules", () => {
  it("adds a rule and goes back to the page, with the words trimmed and no text in the URL", async () => {
    const gym = await tracker("went-to-the-gym", "Went to the gym");
    const res = await postForm("/data-rules", { source: "calendar", match: "  Gym  ", minutes: "", tracker: String(gym) });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/data-rules");
    expect((await rules()).map(({ source, match, min_minutes, tracker_id }) => ({ source, match, min_minutes, tracker_id }))).toEqual([
      { source: "calendar", match: "Gym", min_minutes: null, tracker_id: gym },
    ]);
  });

  it("refuses a tracker that doesn't exist, keeps what was typed, and saves nothing", async () => {
    await tracker("ran", "Ran");
    const trackersBefore = await env.DB.prepare("SELECT count(*) AS n FROM trackers").first("n");
    const res = await postForm("/data-rules", { source: "strava", match: "Run", minutes: "20", tracker: "99999" });
    expect(res.status).toBe(422);
    const html = (await res.text()).replaceAll("&#39;", "'");
    expect(html).toContain("Pick a tracker from the list.");
    expect(html).toContain('value="Run"');
    expect(html).toContain('value="20"');
    expect(await rules()).toEqual([]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM trackers").first("n")).toBe(trackersBefore);
  });

  it.each([
    [{ source: "calendar", match: "", minutes: "", tracker: "T" }, "Write the words to look for, or the workout type."],
    [{ source: "health", match: "Gym", minutes: "", tracker: "T" }, "Pick where the event comes from."],
    [{ source: "calendar", match: "Gym", minutes: "0", tracker: "T" }, "Minutes is a whole number, 1 or more. Or leave it blank."],
    [{ source: "calendar", match: "Gym", minutes: "1.5", tracker: "T" }, "Minutes is a whole number, 1 or more. Or leave it blank."],
    [{ source: "calendar", match: "Gym", minutes: "", tracker: "" }, "Pick a tracker from the list."],
    [{ source: "calendar", match: "Gym", minutes: "", tracker: "abc" }, "Pick a tracker from the list."],
    [{ source: "calendar", match: "Gym", minutes: "", tracker: "12345678901234567890" }, "Pick a tracker from the list."],
  ])("refuses %o with one message, 422", async (form, message) => {
    const id = await tracker("went-to-the-gym", "Went to the gym");
    const res = await postForm("/data-rules", { ...form, tracker: form.tracker === "T" ? String(id) : form.tracker });
    expect(res.status).toBe(422);
    const html = (await res.text()).replaceAll("&#39;", "'");
    expect(html).toContain(message);
    expect(html).toContain("Check the fields marked below.");
    expect(await rules()).toEqual([]);
  });
});

describe("POST /data-rules/:id/delete", () => {
  it("deletes that rule only, and keeps the tracker and its check-ins", async () => {
    const gym = await tracker("went-to-the-gym", "Went to the gym");
    await postForm("/data-rules", { source: "calendar", match: "Gym", tracker: String(gym) });
    await postForm("/data-rules", { source: "calendar", match: "Weights", tracker: String(gym) });
    const [first, second] = await rules();
    if (first === undefined || second === undefined) throw new Error("no rules");
    const res = await postForm(`/data-rules/${String(first.id)}/delete`);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/data-rules");
    expect((await rules()).map((rule) => rule.id)).toEqual([second.id]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM trackers WHERE id = ?").bind(gym).first("n")).toBe(1);
  });

  it.each(["/data-rules/99999/delete", "/data-rules/abc/delete", "/data-rules/1.5/delete", "/data-rules/12345678901234567890/delete"])(
    "%s gets the 404 page",
    async (path) => {
      expect((await postForm(path)).status).toBe(404);
    },
  );

  it("a GET changes nothing", async () => {
    const gym = await tracker("went-to-the-gym", "Went to the gym");
    await postForm("/data-rules", { source: "calendar", match: "Gym", tracker: String(gym) });
    const [rule] = await rules();
    if (rule === undefined) throw new Error("no rule");
    expect((await signedIn(`/data-rules/${String(rule.id)}/delete`)).status).toBe(404);
    expect(await rules()).toHaveLength(1);
  });
});
