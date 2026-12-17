import type { Context } from "hono";
import { localDate } from "../game/dates";
import { HomePage } from "../views/HomePage";
import { loadHome } from "./home-data";

export type AppEnv = { Bindings: Env };

/** A move src/game/ refused: the home screen with its message, 409. */
export async function refuse(c: Context<AppEnv>, message: string): Promise<Response> {
  const data = await loadHome(c.env.DB, localDate(new Date()), null);
  return c.html(<HomePage data={data} refusal={message} />, 409);
}
