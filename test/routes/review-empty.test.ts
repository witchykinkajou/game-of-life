import { describe, expect, it } from "vitest";
import { bannedEverywhere, get, section, textOf } from "../helpers/play";

// Its own file, so the database is empty: every section's calm sentence.
describe("GET /review on an empty week", () => {
  it("shows one calm sentence for each empty section, and links home", async () => {
    const { status, html } = await get("/review");
    expect(status).toBe(200);
    expect(html).toContain("<h1>Sunday review</h1>");
    expect(html).toMatch(/<a class="home-link" href="\/">Home<\/a>/);
    expect(textOf(section(html, "Check-ins"))).toContain("No check-ins this week yet.");
    expect(textOf(section(html, "Finished this week"))).toContain("Nothing finished this week.");
    expect(textOf(section(html, "Active"))).toContain("Nothing active right now.");
    expect(textOf(section(html, "Worth a look"))).toContain("Nothing has gone quiet.");
    expect(textOf(section(html, "Ready to start"))).toContain("Nothing to start right now.");
  });

  it("no streaks: uses none of ui.md's banned words", async () => {
    const text = textOf((await get("/review")).html).toLowerCase();
    for (const word of bannedEverywhere) expect(text).not.toContain(word);
    expect(text).not.toContain("in a row");
  });
});
