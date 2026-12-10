import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import app from "../../src/index";

async function getAreas(): Promise<{ status: number; html: string }> {
  const res = await app.request("/areas", {}, env);
  return { status: res.status, html: await res.text() };
}

// The text of one <section>, found by its heading.
function section(html: string, heading: string): string {
  const start = html.indexOf(`>${heading}</h2>`);
  if (start === -1) throw new Error(`no section headed ${heading}`);
  const end = html.indexOf("</section>", start);
  return html.slice(start, end);
}

const bannedEverywhere = ["streak", "missed", "failed", "behind", "overdue", "penalty"];
const bannedInEffortAreas = ["xp", "points", "score", "grade", "rank", "percent", "level-up"];

describe("GET /areas, the All areas page", () => {
  it("renders its heading, a link home and the three groups in order", async () => {
    const { status, html } = await getAreas();
    expect(status).toBe(200);
    expect(html).toContain("<h1>All areas</h1>");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
    const order = ["Full game", "Effort only", "Not decided yet"].map((h) => html.indexOf(`>${h}</h2>`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("puts each area under its mode's heading", async () => {
    const { html } = await getAreas();
    expect(section(html, "Full game")).toMatch(/Work.*Money.*Home.*Physical health/s);
    expect(section(html, "Effort only")).toMatch(
      /Faith and spirituality.*Marriage.*Children.*Relationships.*Service and giving.*Adventure/s,
    );
    expect(section(html, "Not decided yet")).toMatch(/Hobbies.*Mental and emotional health/s);
    expect(section(html, "Full game")).not.toContain("Marriage");
    expect(section(html, "Effort only")).not.toContain("Hobbies");
  });

  it("no streaks: the All areas page uses none of ui.md's banned words", async () => {
    const text = (await getAreas()).html.toLowerCase();
    for (const word of bannedEverywhere) expect(text).not.toContain(word);
  });

  it("effort areas are never scored: the Effort only and Not decided yet sections show no XP, points, score, grade, rank, percent, digits or progress element", async () => {
    const { html } = await getAreas();
    for (const heading of ["Effort only", "Not decided yet"]) {
      const markup = section(html, heading).toLowerCase();
      const text = markup.replace(/<[^>]*>/g, " ");
      for (const word of bannedInEffortAreas) expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
      expect(text).not.toContain("%");
      expect(text).not.toMatch(/\d/);
      expect(markup).not.toContain("<progress");
      expect(markup).not.toContain("progressbar");
      expect(markup).not.toContain("<meter");
    }
  });
});
