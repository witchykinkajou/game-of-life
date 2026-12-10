import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { listAreas } from "../../src/db/areas";

// game-rules.md § Areas and modes, in seed order.
const expected = [
  { slug: "work", name: "Work", mode: "full" },
  { slug: "money", name: "Money", mode: "full" },
  { slug: "home", name: "Home", mode: "full" },
  { slug: "physical-health", name: "Physical health", mode: "full" },
  { slug: "faith-and-spirituality", name: "Faith and spirituality", mode: "effort" },
  { slug: "marriage", name: "Marriage", mode: "effort" },
  { slug: "children", name: "Children", mode: "effort" },
  { slug: "relationships", name: "Relationships", mode: "effort" },
  { slug: "service-and-giving", name: "Service and giving", mode: "effort" },
  { slug: "adventure", name: "Adventure", mode: "effort" },
  { slug: "hobbies", name: "Hobbies", mode: "undecided" },
  { slug: "mental-and-emotional-health", name: "Mental and emotional health", mode: "undecided" },
] as const;

describe("listAreas", () => {
  it("returns the twelve seeded areas with the modes in game-rules.md, in order", async () => {
    const areas = await listAreas(env.DB);
    expect(areas.map(({ slug, name, mode }) => ({ slug, name, mode }))).toEqual(expected);
  });

  it("gives every area a unique slug and sort", async () => {
    const areas = await listAreas(env.DB);
    expect(new Set(areas.map((a) => a.slug)).size).toBe(12);
    expect(new Set(areas.map((a) => a.sort)).size).toBe(12);
  });

  it("refuses a mode outside full, effort and undecided", async () => {
    await expect(
      env.DB.prepare("INSERT INTO areas (slug, name, mode, sort) VALUES (?, ?, ?, ?)")
        .bind("test-area", "Test area", "scored", 99)
        .run(),
    ).rejects.toThrow(/CHECK constraint failed/);
  });
});
