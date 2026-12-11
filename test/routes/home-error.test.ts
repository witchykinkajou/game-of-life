import { env } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import { signedIn } from "../helpers/request";

// Its own file: it drops a table, and storage is shared by the tests in a file.
it("shows one plain sentence, a Try again link and no stack trace when the database fails", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  await env.DB.prepare("DROP TABLE areas").run();

  const res = await signedIn("/?q=private");
  const html = await res.text();
  expect(res.status).toBe(500);
  expect(html).toContain("<p>Something went wrong.</p>");
  expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Try again<\/a>/);
  expect(html).toMatch(/<meta name="viewport" content="[^"]*viewport-fit=cover/);
  expect(html).not.toMatch(/at .*\.ts|D1_ERROR|SQLITE|no such table/i);

  // privacy.md § Logs: method, route pattern and error name, nothing else.
  expect(logged).toHaveBeenCalledTimes(1);
  const line: unknown = JSON.parse(String(logged.mock.calls[0]?.[0]));
  expect(line).toEqual({ message: "request failed", method: "GET", route: "/", error: "Error" });
  logged.mockRestore();
});
