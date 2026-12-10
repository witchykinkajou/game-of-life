import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { listTrackers, trackerSlug } from "../../src/db/trackers";

describe("trackerSlug", () => {
  it("lowercases and joins words with hyphens", () => {
    expect(trackerSlug("Walked 20 minutes")).toBe("walked-20-minutes");
    expect(trackerSlug("Read a book")).toBe("read-a-book");
  });

  it("drops spaces and punctuation at the ends and runs of them inside", () => {
    expect(trackerSlug("  Prayed! ")).toBe("prayed");
    expect(trackerSlug("Wrote -- today")).toBe("wrote-today");
  });

  it("gives the same slug whatever the case", () => {
    expect(trackerSlug("walked 20 minutes")).toBe(trackerSlug("Walked 20 Minutes"));
  });

  it("is empty when there are no letters or digits", () => {
    expect(trackerSlug("!!!")).toBe("");
    expect(trackerSlug("")).toBe("");
  });
});

describe("listTrackers", () => {
  it("is empty on a new database", async () => {
    expect(await listTrackers(env.DB)).toEqual([]);
  });

  it("lists trackers by label", async () => {
    await env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?), (?, ?, ?)")
      .bind("wrote-today", "Wrote today", "2027-01-01T12:00:00.000Z", "read-a-book", "Read a book", "2027-01-01T12:00:00.000Z")
      .run();
    const trackers = await listTrackers(env.DB);
    expect(trackers.map(({ slug, label }) => ({ slug, label }))).toEqual([
      { slug: "read-a-book", label: "Read a book" },
      { slug: "wrote-today", label: "Wrote today" },
    ]);
  });

  it("refuses a second tracker with the same slug", async () => {
    await expect(
      env.DB.prepare("INSERT INTO trackers (slug, label, created_at) VALUES (?, ?, ?)")
        .bind("read-a-book", "read a book", "2027-01-02T12:00:00.000Z")
        .run(),
    ).rejects.toThrow(/UNIQUE constraint failed/);
  });
});
