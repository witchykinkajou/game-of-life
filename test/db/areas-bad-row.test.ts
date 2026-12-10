import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { listAreas } from "../../src/db/areas";

// Its own file: it writes a bad row, and storage is shared by the tests in a file.
it("refuses a row whose shape doesn't match an area", async () => {
  await env.DB.prepare("INSERT INTO areas (slug, name, mode, sort) VALUES (?, ?, ?, ?)")
    .bind("test-area", "Test area", "full", "not a number")
    .run();
  await expect(listAreas(env.DB)).rejects.toThrow(TypeError);
});
