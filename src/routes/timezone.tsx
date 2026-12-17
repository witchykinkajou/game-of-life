import type { MiddlewareHandler } from "hono";
import { DEFAULT_TIME_ZONE } from "../game/config";
import { isTimeZone, setTimeZone } from "../game/dates";
import { NotSetUpPage } from "../views/SignInPage";
import type { AppEnv } from "./refuse";

// The player's time zone (architecture.md § Times). Runs first, before sign-in,
// so every route reads "today" in the same zone. Left out, TIME_ZONE falls back
// to DEFAULT_TIME_ZONE. A value Intl doesn't know refuses everything (503), as
// a missing secret does: a wrong zone would quietly file check-ins on the wrong day.

export const BAD_TIME_ZONE = "TIME_ZONE in wrangler.jsonc isn't a time zone. Use a name like America/Chicago or Europe/London.";

export const useTimeZone: MiddlewareHandler<AppEnv> = async (c, next) => {
  const bindings: { TIME_ZONE?: unknown } = c.env;
  const value = bindings.TIME_ZONE ?? DEFAULT_TIME_ZONE;
  if (!isTimeZone(value)) {
    return c.req.path.startsWith("/api/")
      ? c.text(BAD_TIME_ZONE, 503)
      : c.html(<NotSetUpPage message={BAD_TIME_ZONE} />, 503);
  }
  setTimeZone(value);
  await next();
};
