import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE, SESSION_SECONDS, signSession } from "../../src/auth/session";
import { trackerSlug } from "../../src/db/trackers";
import app from "../../src/index";
import { activeCount, addBranch, clearPlay, move, number, textOf } from "../helpers/play";
import { sessionCookie, shortcutAuth } from "../helpers/request";

// B-153: one passphrase signs Rob in; a signed cookie keeps him in for a year;
// a Shortcut sends its own token. The secrets are vitest.config.ts's made-up ones.

beforeEach(clearPlay);

afterEach(() => {
  vi.restoreAllMocks();
});

const PRODUCTION = "https://life.example.com";
const WRONG = "That passphrase isn't right.";
const NO_TOKEN = "This Shortcut's token is missing or wrong: it needs a header named Authorization with the value Bearer, a space, and the token.";
const NOT_SET_UP = "Sign-in isn't set up yet: a secret is missing. runbook.md says how to set them.";

type SecretName = "APP_PASSPHRASE" | "SHORTCUT_TOKEN" | "SESSION_SECRET";
type Bindings = { DB: D1Database; SIGN_IN_LIMIT: RateLimit } & Partial<Record<SecretName, string | undefined>>;

/**
 * Never refuses, so the many sign-ins below don't spend the real binding's
 * 5 a minute. "the sign-in rate limit" tests the real one.
 */
const NO_LIMIT: RateLimit = { limit: () => Promise.resolve({ success: true }) };

/** The bindings with one secret set to `value`: undefined is a secret never set. */
function bindings(name: SecretName | null = null, value?: string): Bindings {
  const pick = (secret: SecretName, set: string) => (secret === name ? value : set);
  return {
    DB: env.DB,
    SIGN_IN_LIMIT: NO_LIMIT,
    APP_PASSPHRASE: pick("APP_PASSPHRASE", env.APP_PASSPHRASE),
    SHORTCUT_TOKEN: pick("SHORTCUT_TOKEN", env.SHORTCUT_TOKEN),
    SESSION_SECRET: pick("SESSION_SECRET", env.SESSION_SECRET),
  };
}

async function request(path: string, init: RequestInit = {}, with_: Bindings = bindings()): Promise<Response> {
  return app.request(path, init, with_);
}

function withCookie(cookie: string): RequestInit {
  return { headers: { cookie } };
}

async function signIn(passphrase: string | null, origin = PRODUCTION, with_: Bindings = bindings()): Promise<Response> {
  const body = new URLSearchParams(passphrase === null ? {} : { passphrase });
  return request(`${origin}/sign-in`, { method: "POST", body }, with_);
}

function expectToSignIn(res: Response): void {
  expect(res.status).toBe(303);
  expect(res.headers.get("location")).toBe("/sign-in");
}

/** The session cookie a response sets, as name=value, or null. */
function cookieSet(res: Response): string | null {
  const header = res.headers.get("set-cookie");
  return header === null ? null : (header.split(";")[0] ?? null);
}

async function startCounting(tracker: string): Promise<number> {
  const [id] = await addBranch("physical-health", tracker, [{ title: tracker, target: { trackerLabel: tracker, kind: "rolling", count: 3, windowDays: 7 } }]);
  if (id === undefined) throw new Error("no level");
  await move("start", id);
  const trackerId = await number("SELECT id AS n FROM trackers WHERE slug = ?", trackerSlug(tracker));
  return trackerId;
}

async function checkinCount(): Promise<number> {
  return number("SELECT count(*) AS n FROM checkins");
}

async function api(body: unknown, headers: Record<string, string>, with_: Bindings = bindings()): Promise<Response> {
  return request("/api/checkins", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }, with_);
}

describe("signed out", () => {
  it("every page redirects to /sign-in, unknown ones too", async () => {
    const [level] = await addBranch("money", "Know the numbers", [{ title: "List every account" }]);
    const branch = await number("SELECT branch_id AS n FROM nodes WHERE id = ?", level ?? 0);
    for (const path of ["/", "/?finished=1", "/areas", "/areas/money/branches/new", `/branches/${String(branch)}`, "/no-such-page", "/sign-in/"]) {
      expectToSignIn(await request(path));
    }
  });

  it("every move, check-in and new branch is refused, and nothing changes", async () => {
    const trackerId = await startCounting("Walked before work");
    const [plain] = await addBranch("home", "Fix the gate", [{ title: "Fix the gate" }]);
    const node = String(plain ?? 0);
    const before = { active: await activeCount(), checkins: await checkinCount(), branches: await number("SELECT count(*) AS n FROM branches") };

    const body = new URLSearchParams({ rows: "1", name: "Sneaky", "title-0": "Sneaky", "finish-0": "Done", "kind-0": "rolling" });
    for (const path of [`/nodes/${node}/start`, `/nodes/${node}/finish`, `/nodes/${node}/shelve`, `/checkins/${String(trackerId)}`, `/checkins/${String(trackerId)}/undo`, "/sign-out"]) {
      expectToSignIn(await request(path, { method: "POST" }));
    }
    expectToSignIn(await request("/areas/home/branches", { method: "POST", body }));

    expect({ active: await activeCount(), checkins: await checkinCount(), branches: await number("SELECT count(*) AS n FROM branches") }).toEqual(before);
  });

  it("the sign-in page needs no session: one passphrase field, and no link home", async () => {
    const res = await request("/sign-in");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("<h1>Sign in</h1>");
    expect(html).toContain("<title>Sign in · Game of Life</title>");
    expect(html).toMatch(/<form method="post" action="\/sign-in" novalidate="">/);
    expect(html).toMatch(/<label for="passphrase">Passphrase<\/label>/);
    expect(html).toMatch(/<input id="passphrase" name="passphrase" type="password" autocomplete="current-password"/);
    expect(html.match(/<input /g)).toHaveLength(1);
    expect(html).toMatch(/<button class="button" type="submit">Sign in<\/button>/);
    // Add to Home Screen works from here, before signing in.
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest"/>');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>');
    expect(html).not.toContain('href="/"');
    expect(html).not.toContain(WRONG);
  });
});

describe("POST /sign-in", () => {
  it("the right passphrase sets a year-long HttpOnly, Secure, SameSite=Lax cookie and lands on the home screen", async () => {
    const res = await signIn(env.APP_PASSPHRASE);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/");
    const header = res.headers.get("set-cookie") ?? "";
    expect(header).toMatch(new RegExp(`^${SESSION_COOKIE}=v1\\.\\d+\\.[0-9a-f]{64}; `));
    const attributes = header.split("; ").slice(1).sort();
    expect(attributes).toEqual(["HttpOnly", `Max-Age=${String(SESSION_SECONDS)}`, "Path=/", "SameSite=Lax", "Secure"]);

    const home = await request(`${PRODUCTION}/`, withCookie(cookieSet(res) ?? ""));
    expect(home.status).toBe(200);
    expect(await home.text()).toContain("<h1>Level 1</h1>");
  });

  it("a wrong passphrase gets one plain sentence, no hint and no cookie", async () => {
    const typed = "a guess that is wrong";
    const res = await signIn(typed);
    const html = await res.text();
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(html.replaceAll("&#39;", "'")).toContain(`<p class="error" id="error-passphrase">${WRONG}</p>`);
    expect(html).toMatch(/<input id="passphrase" name="passphrase" type="password" autocomplete="current-password" aria-invalid="true" aria-describedby="error-passphrase"/);
    expect(html).not.toContain(typed);
    expect(html).not.toContain(env.APP_PASSPHRASE);
    // One sentence: nothing about length, case or how close the guess was.
    expect(textOf(html)).not.toMatch(/characters|letters|case|close|hint|try again/i);
  });

  it("refuses an empty passphrase, a missing one, and near misses the same way", async () => {
    const near = [env.APP_PASSPHRASE.toUpperCase(), `${env.APP_PASSPHRASE} `, ` ${env.APP_PASSPHRASE}`, env.APP_PASSPHRASE.slice(0, -1)];
    for (const passphrase of ["", null, ...near]) {
      const res = await signIn(passphrase);
      expect(res.status, String(passphrase)).toBe(401);
      expect(res.headers.get("set-cookie")).toBeNull();
      expect((await res.text()).replaceAll("&#39;", "'")).toContain(WRONG);
    }
  });

  it("drops Secure only on plain http to the Mac or the Wi-Fi, where wrangler dev runs", async () => {
    for (const origin of ["http://localhost:8787", "http://192.168.1.20:8787"]) {
      const header = (await signIn(env.APP_PASSPHRASE, origin)).headers.get("set-cookie") ?? "";
      expect(header, origin).toContain("HttpOnly");
      expect(header, origin).not.toContain("Secure");
    }
    expect((await signIn(env.APP_PASSPHRASE, "http://life.example.com")).headers.get("set-cookie")).toContain("; Secure");
  });
});

describe("the session cookie", () => {
  it("lets Rob in for a year", async () => {
    const res = await request("/", withCookie(await sessionCookie(new Date(Date.now() - (SESSION_SECONDS - 60) * 1000))));
    expect(res.status).toBe(200);
  });

  it("is refused once a year old, changed, signed with another secret, or garbage", async () => {
    const good = await sessionCookie();
    const flipped = good.endsWith("0") ? `${good.slice(0, -1)}1` : `${good.slice(0, -1)}0`;
    const cookies = [
      await sessionCookie(new Date(Date.now() - SESSION_SECONDS * 1000)),
      flipped,
      `${SESSION_COOKIE}=${await signSession("another made-up secret", new Date())}`,
      `${SESSION_COOKIE}=yes`,
      `${SESSION_COOKIE}=`,
      `other=${good.split("=")[1] ?? ""}`,
    ];
    for (const cookie of cookies) expectToSignIn(await request("/", withCookie(cookie)));
  });

  it("isn't enough for the Shortcut route, and the Shortcut token isn't enough for a page", async () => {
    const trackerId = await startCounting("Walked after dinner");
    const before = await checkinCount();
    const res = await api({ tracker: "walked-after-dinner" }, { cookie: await sessionCookie() });
    expect(res.status).toBe(401);
    expectToSignIn(await request("/", { headers: { authorization: shortcutAuth() } }));
    expectToSignIn(await request(`/checkins/${String(trackerId)}`, { method: "POST", headers: { authorization: shortcutAuth() } }));
    expect(await checkinCount()).toBe(before);
  });
});

describe("POST /sign-out", () => {
  it("clears the cookie and goes to /sign-in", async () => {
    const res = await request(`${PRODUCTION}/sign-out`, { method: "POST", headers: { cookie: await sessionCookie() } });
    expectToSignIn(res);
    const header = res.headers.get("set-cookie") ?? "";
    expect(header).toMatch(new RegExp(`^${SESSION_COOKIE}=; `));
    expect(header).toContain("Max-Age=0");
    expect(header).toContain("Path=/");
  });
});

describe("POST /api/checkins needs the Shortcut token", () => {
  it("refuses no token, a wrong one, an empty one, and the token sent another way", async () => {
    await startCounting("Walked at noon");
    const before = await checkinCount();
    const refused: Record<string, string>[] = [
      {},
      { authorization: "Bearer a-wrong-token" },
      { authorization: "Bearer " },
      { authorization: env.SHORTCUT_TOKEN },
      { authorization: `Basic ${env.SHORTCUT_TOKEN}` },
      { authorization: `Bearer ${env.SHORTCUT_TOKEN}x` },
      { "x-shortcut-token": env.SHORTCUT_TOKEN },
    ];
    for (const headers of refused) {
      const res = await api({ tracker: "walked-at-noon" }, headers);
      expect(res.status, JSON.stringify(headers)).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe("Bearer");
      expect(await res.text()).toBe(NO_TOKEN);
    }
    expect(await checkinCount()).toBe(before);
  });

  it("takes the right token, with the scheme in any case", async () => {
    await startCounting("Walked at dusk");
    const before = await checkinCount();
    expect((await api({ tracker: "walked-at-dusk" }, { authorization: shortcutAuth() })).status).toBe(201);
    expect((await api({ tracker: "walked-at-dusk" }, { authorization: `bearer ${env.SHORTCUT_TOKEN}` })).status).toBe(200);
    expect(await checkinCount()).toBe(before + 1);
  });
});

describe("a missing secret fails closed", () => {
  const names = ["APP_PASSPHRASE", "SHORTCUT_TOKEN", "SESSION_SECRET"] as const;

  for (const name of names) {
    for (const how of ["missing", "empty"] as const) {
      it(`${name} ${how}: every page, sign-in and the Shortcut route refuse with one sentence`, async () => {
        await startCounting(`Walked, ${name} ${how}`);
        const before = await checkinCount();
        const without = bindings(name, how === "empty" ? "" : undefined);
        const cookie = await sessionCookie();

        for (const res of [await request("/", withCookie(cookie), without), await request("/sign-in", {}, without), await signIn(env.APP_PASSPHRASE, PRODUCTION, without)]) {
          expect(res.status).toBe(503);
          expect(res.headers.get("set-cookie")).toBeNull();
          const html = (await res.text()).replaceAll("&#39;", "'");
          expect(html).toContain(`<p>${NOT_SET_UP}</p>`);
          // ui.md § States: a way to retry, and no field that would only refuse again.
          expect(html).toMatch(/<a class="button" href="\/">Try again<\/a>/);
          expect(html).not.toContain("<input");
        }
        const fromShortcut = await api({ tracker: trackerSlug(`Walked, ${name} ${how}`) }, { authorization: shortcutAuth() }, without);
        expect(fromShortcut.status).toBe(503);
        expect(await fromShortcut.text()).toBe(NOT_SET_UP);
        expect(await checkinCount()).toBe(before);
      });
    }
  }
});

describe("privacy.md § Logs", () => {
  it("signing in, signing out and the token check log nothing", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    await startCounting("Walked by the river");

    const signedIn = await signIn(env.APP_PASSPHRASE);
    await request("/", withCookie(cookieSet(signedIn) ?? ""));
    await signIn("a wrong guess");
    await request(`${PRODUCTION}/sign-out`, { method: "POST", headers: { cookie: await sessionCookie() } });
    await request("/");
    await request("/", withCookie(`${SESSION_COOKIE}=v1.1.${"0".repeat(64)}`));
    await api({ tracker: "walked-by-the-river" }, { authorization: shortcutAuth() });
    await api({ tracker: "walked-by-the-river" }, { authorization: "Bearer a-wrong-token" });
    await request("/", withCookie(await sessionCookie()), bindings("SESSION_SECRET", undefined));

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe("the sign-in rate limit", () => {
  const TOO_MANY = "Too many tries. Wait a minute, then try again.";

  /** A limiter that answers `success` and records the keys it was asked about. */
  function fakeLimit(success: boolean): { limiter: RateLimit; keys: string[] } {
    const keys: string[] = [];
    const limiter: RateLimit = {
      limit: ({ key }) => {
        keys.push(key);
        return Promise.resolve({ success });
      },
    };
    return { limiter, keys };
  }

  async function signInFrom(ip: string, passphrase: string, limiter: RateLimit = env.SIGN_IN_LIMIT): Promise<Response> {
    const body = new URLSearchParams({ passphrase });
    return request(`${PRODUCTION}/sign-in`, { method: "POST", body, headers: { "cf-connecting-ip": ip } }, { ...bindings(), SIGN_IN_LIMIT: limiter });
  }

  it("refuses with 429 once the limit is spent, even with the right passphrase", async () => {
    const { limiter } = fakeLimit(false);
    const res = await signInFrom("192.0.2.1", env.APP_PASSPHRASE, limiter);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(cookieSet(res)).toBeNull();
    expect(await res.text()).toContain(TOO_MANY);
  });

  it("counts each try by the caller's IP address", async () => {
    const { limiter, keys } = fakeLimit(true);
    await signInFrom("192.0.2.7", "a wrong guess", limiter);
    await signInFrom("192.0.2.7", env.APP_PASSPHRASE, limiter);
    expect(keys).toEqual(["sign-in:192.0.2.7", "sign-in:192.0.2.7"]);
  });

  it("doesn't count showing the form", async () => {
    const { limiter, keys } = fakeLimit(false);
    const res = await request("/sign-in", {}, { ...bindings(), SIGN_IN_LIMIT: limiter });
    expect(res.status).toBe(200);
    expect(keys).toEqual([]);
  });

  it("with the real binding, the sixth try in a minute from one address is refused", async () => {
    const ip = "198.51.100.23";
    for (let i = 0; i < 5; i++) expect((await signInFrom(ip, "a wrong guess")).status).toBe(401);
    expect((await signInFrom(ip, env.APP_PASSPHRASE)).status).toBe(429);
    expect((await signInFrom("198.51.100.24", env.APP_PASSPHRASE)).status).toBe(303);
  });
});
