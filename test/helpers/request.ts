import { env } from "cloudflare:workers";
import { SESSION_COOKIE, signSession } from "../../src/auth/session";
import app from "../../src/index";

// Every page needs a session since B-153, and /api/ needs the Shortcut token.
// The secrets are vitest.config.ts's made-up ones.

/** A Cookie header for a session signed now, the way POST /sign-in signs one. */
export async function sessionCookie(now = new Date()): Promise<string> {
  return `${SESSION_COOKIE}=${await signSession(env.SESSION_SECRET, now)}`;
}

/** app.request with a signed-in session cookie. */
export async function signedIn(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("cookie", await sessionCookie());
  return app.request(path, { ...init, headers }, env);
}

/** The Authorization header a Shortcut sends. */
export function shortcutAuth(): string {
  return `Bearer ${env.SHORTCUT_TOKEN}`;
}
