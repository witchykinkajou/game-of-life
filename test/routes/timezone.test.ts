import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE } from "../../src/game/config";
import { setTimeZone, timeZone } from "../../src/game/dates";
import app from "../../src/index";
import { BAD_TIME_ZONE } from "../../src/routes/timezone";
import { sessionCookie, shortcutAuth } from "../helpers/request";

// TIME_ZONE in wrangler.jsonc: each player sets their own (architecture.md § Times).

afterEach(() => {
  setTimeZone(DEFAULT_TIME_ZONE);
});

async function home(zone: string | undefined): Promise<Response> {
  const bindings: Record<string, unknown> = { ...env, TIME_ZONE: zone };
  if (zone === undefined) delete bindings.TIME_ZONE;
  return app.request("/", { headers: { cookie: await sessionCookie() } }, bindings);
}

describe("TIME_ZONE", () => {
  it("is read from wrangler.jsonc", () => {
    expect(env.TIME_ZONE).toBe("America/New_York");
  });

  it("sets the zone the request reads today in", async () => {
    const res = await home("Asia/Tokyo");
    expect(res.status).toBe(200);
    expect(timeZone()).toBe("Asia/Tokyo");
  });

  it("falls back to the default when left out", async () => {
    setTimeZone("Asia/Tokyo");
    const res = await home(undefined);
    expect(res.status).toBe(200);
    expect(timeZone()).toBe(DEFAULT_TIME_ZONE);
  });

  it("refuses every page and the API with 503 when it isn't a time zone", async () => {
    const page = await home("Mars/Olympus");
    expect(page.status).toBe(503);
    expect(await page.text()).toContain(BAD_TIME_ZONE.replace("'", "&#39;"));

    const api = await app.request(
      "/api/checkins",
      { method: "POST", headers: { authorization: shortcutAuth(), "content-type": "application/json" }, body: "{}" },
      { ...env, TIME_ZONE: "Mars/Olympus" },
    );
    expect(api.status).toBe(503);
    expect(await api.text()).toBe(BAD_TIME_ZONE);
    expect(timeZone()).toBe(DEFAULT_TIME_ZONE);
  });
});
