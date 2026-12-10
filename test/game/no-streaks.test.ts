import { describe, expect, it } from "vitest";

// Every source file and migration, as raw text, read when the tests are built.
const files = import.meta.glob(["../../src/**/*.{ts,tsx}", "../../migrations/*.sql"], {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("no streaks: no streak or consecutive-day concept in src/ or migrations/", () => {
  it("reads the files it should", () => {
    expect(Object.keys(files)).toContain("../../src/game/areas.ts");
    expect(Object.keys(files)).toContain("../../src/index.ts");
    expect(Object.keys(files)).toContain("../../migrations/0001_areas.sql");
  });

  it("finds neither word in any file, in any case, comments included", () => {
    const hits: string[] = [];
    for (const [path, text] of Object.entries(files)) {
      if (typeof text !== "string") throw new TypeError(`${path} did not load as text`);
      if (/streak|consecutive/i.test(text)) hits.push(path);
    }
    expect(hits).toEqual([]);
  });
});
