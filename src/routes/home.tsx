import { Hono } from "hono";
import { localDate } from "../game/dates";
import { HomePage } from "../views/HomePage";
import { wholeNumber } from "./branch-form";
import { loadHome } from "./home-data";

export const home = new Hono<{ Bindings: Env }>();

// `?finished=<id>` after a finish: one line saying what was finished, and the
// next level to choose from. Reading it changes nothing.
home.get("/", async (c) => {
  const finished = wholeNumber(c.req.query("finished") ?? "");
  const data = await loadHome(c.env.DB, localDate(new Date()), finished);
  return c.html(<HomePage data={data} refusal={null} />);
});
