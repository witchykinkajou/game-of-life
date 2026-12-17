import { describe, expect, it } from "vitest";
import { bannedEverywhere, get, hasSection, textOf } from "../helpers/play";

// Its own file, so the database has no branches at all: the first-run screen.
describe("GET / on first run", () => {
  it("shows Level 1, no XP yet, one sentence and a link to add a branch", async () => {
    const { status, html } = await get("/");
    expect(status).toBe(200);
    expect(html).toContain("<h1>Level 1</h1>");
    expect(html).toContain('<p class="xp">0 of 100 XP to level 2</p>');
    expect(html).toContain("<p>No branches yet.</p>");
    expect(html).toMatch(/<a class="button" href="\/areas">Add a branch<\/a>/);
    expect(hasSection(html, "Active")).toBe(false);
    expect(hasSection(html, "Available")).toBe(false);
  });

  it("links to the Tree, and Add a branch opens the area list that used to be here", async () => {
    const { html } = await get("/");
    expect(html).toMatch(/<a [^>]*href="\/tree"[^>]*>Tree<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/areas"[^>]*>Add a branch<\/a>/);
    expect(html).not.toContain("Effort only");
  });

  it("is ready for the iPhone home screen", async () => {
    const { html } = await get("/");
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png"');
    expect(html).toMatch(/<meta name="viewport" content="[^"]*viewport-fit=cover/);
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="default"');
  });

  it("no streaks: the home screen uses none of ui.md's banned words", async () => {
    const text = textOf((await get("/")).html).toLowerCase();
    for (const word of bannedEverywhere) expect(text).not.toContain(word);
  });
});
