import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { readSecrets, sameSecret, secureCookie, SESSION_COOKIE, SESSION_SECONDS, signSession, verifySession } from "../auth/session";
import { NotSetUpPage, SignInPage } from "../views/SignInPage";
import type { AppEnv } from "./refuse";

// Sign-in (B-153, privacy.md § Access). requireSignIn runs before every route,
// so a new route is covered with no code of its own. Files in public/ never get
// here: Workers static assets answer first. Nothing here logs.

const NOT_SET_UP = "Sign-in isn't set up yet: a secret is missing. runbook.md says how to set them.";
const NO_TOKEN = "This Shortcut's token is missing or wrong: it needs a header named Authorization with the value Bearer, a space, and the token.";
const WRONG_PASSPHRASE = "That passphrase isn't right.";
const TOO_MANY = "Too many tries. Wait a minute, then try again.";

/** The scheme in any case (RFC 9110), one or more spaces, then the token. */
const BEARER = /^Bearer +(\S+)$/i;

function notSetUp(c: Context<AppEnv>): Response | Promise<Response> {
  return c.req.path.startsWith("/api/") ? c.text(NOT_SET_UP, 503) : c.html(<NotSetUpPage message={NOT_SET_UP} />, 503);
}

/**
 * In order: a missing secret refuses everything (503); /sign-in is open;
 * /api/ takes only the Shortcut token (401); every other path, unknown ones
 * too, takes only a valid session cookie (303 to /sign-in).
 */
export const requireSignIn: MiddlewareHandler<AppEnv> = async (c, next) => {
  const secrets = readSecrets(c.env);
  if (secrets === null) return notSetUp(c);
  const path = c.req.path;
  if (path === "/sign-in") {
    await next();
    return;
  }
  if (path.startsWith("/api/")) {
    const token = BEARER.exec(c.req.header("authorization") ?? "")?.[1];
    if (token === undefined || !(await sameSecret(token, secrets.shortcutToken))) {
      return c.text(NO_TOKEN, 401, { "www-authenticate": "Bearer" });
    }
    await next();
    return;
  }
  const session = getCookie(c, SESSION_COOKIE);
  if (session === undefined || !(await verifySession(secrets.sessionSecret, session, new Date()))) {
    return c.redirect("/sign-in", 303);
  }
  await next();
};

export const auth = new Hono<AppEnv>();

auth.get("/sign-in", (c) => c.html(<SignInPage error={null} />));

// Always lands on /: no return-to parameter, so nothing to redirect elsewhere.
auth.post("/sign-in", async (c) => {
  const secrets = readSecrets(c.env);
  if (secrets === null) return notSetUp(c);
  // Counted before the passphrase is read, so a wrong guess and a right one
  // cost the same. The IP is only the counter's key: never stored or logged.
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  if (!(await c.env.SIGN_IN_LIMIT.limit({ key: `sign-in:${ip}` })).success) {
    return c.html(<SignInPage error={TOO_MANY} />, 429, { "retry-after": "60" });
  }
  const given = (await c.req.parseBody())["passphrase"];
  if (typeof given !== "string" || !(await sameSecret(given, secrets.passphrase))) {
    return c.html(<SignInPage error={WRONG_PASSPHRASE} />, 401);
  }
  setCookie(c, SESSION_COOKIE, await signSession(secrets.sessionSecret, new Date()), {
    path: "/",
    httpOnly: true,
    secure: secureCookie(new URL(c.req.url)),
    sameSite: "Lax",
    maxAge: SESSION_SECONDS,
  });
  return c.redirect("/", 303);
});

// This device only. Changing SESSION_SECRET signs out every device.
auth.post("/sign-out", (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: "/", httpOnly: true, secure: secureCookie(new URL(c.req.url)), sameSite: "Lax" });
  return c.redirect("/sign-in", 303);
});
