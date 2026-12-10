import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import app from "../../src/index";

// The tree on a new database: nothing added yet. Storage is fresh per test
// file, so this file never adds a branch.

async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await app.request(path, {}, env);
  return { status: res.status, html: (await res.text()).replaceAll("&#39;", "'") };
}

const areas = [
  ["work", "Work"],
  ["money", "Money"],
  ["home", "Home"],
  ["physical-health", "Physical health"],
  ["faith-and-spirituality", "Faith and spirituality"],
  ["marriage", "Marriage"],
  ["children", "Children"],
  ["relationships", "Relationships"],
  ["service-and-giving", "Service and giving"],
  ["adventure", "Adventure"],
  ["hobbies", "Hobbies"],
  ["mental-and-emotional-health", "Mental and emotional health"],
] as const;

describe("GET /tree on a new database", () => {
  it("shows the three groups in order under the Tree heading", async () => {
    const { status, html } = await get("/tree");
    expect(status).toBe(200);
    expect(html).toContain("<h1>Tree</h1>");
    const order = ["Full game", "Effort only", "Not decided yet"].map((h) => html.indexOf(`>${h}</h2>`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("lists all twelve areas in order, each linking to its area page", async () => {
    const { html } = await get("/tree");
    const positions = areas.map(([slug, name]) => html.indexOf(`<a class="tree-area" href="/areas/${slug}">${name}</a>`));
    expect(positions.every((i) => i > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("gives every area the empty line, with Add one linking to its add-branch form", async () => {
    const { html } = await get("/tree");
    expect(html.match(/No branches yet\./g)).toHaveLength(12);
    for (const [slug] of areas) {
      expect(html).toMatch(new RegExp(`No branches yet\\. <a [^>]*href="/areas/${slug}/branches/new"[^>]*>Add one</a>\\.`));
    }
    expect(html).not.toContain("Active:");
  });

  it("links home from the top bar", async () => {
    const { html } = await get("/tree");
    expect(html).toContain('<nav class="top"><a class="home-link" href="/">Home</a>');
  });
});

describe("GET /areas/:slug on a new database", () => {
  it("names the area and its mode, says there are no branches, and offers Add a branch", async () => {
    const { status, html } = await get("/areas/physical-health");
    expect(status).toBe(200);
    expect(html).toContain("<h1>Physical health</h1>");
    expect(html).toContain("Full game");
    expect(html).toContain("No branches yet.");
    expect(html).toMatch(/<a [^>]*href="\/areas\/physical-health\/branches\/new"[^>]*>Add a branch<\/a>/);
    expect(html).toContain('<nav class="top"><a class="home-link" href="/">Home</a>');
    expect(html).toMatch(/<nav class="top">.*<a [^>]*href="\/tree"[^>]*>Tree<\/a>.*<\/nav>/s);
  });

  it("says effort in words in an effort area, and in an undecided one", async () => {
    expect((await get("/areas/marriage")).html).toContain("Effort only. Levels here count what you put in.");
    expect((await get("/areas/hobbies")).html).toContain("Not decided yet. For now, levels here count what you put in.");
  });

  it("shows the not-found page for an unknown area", async () => {
    const { status, html } = await get("/areas/nowhere");
    expect(status).toBe(404);
    expect(html).toContain("That page doesn't exist.");
  });
});

describe("GET / links to the tree", () => {
  it("has a Tree link", async () => {
    const { html } = await get("/");
    expect(html).toMatch(/<a [^>]*href="\/tree"[^>]*>Tree<\/a>/);
  });
});
