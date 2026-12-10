import { Hono } from "hono";
import { listAreas } from "../db/areas";
import { HomePage } from "../views/HomePage";

export const home = new Hono<{ Bindings: Env }>();

home.get("/", async (c) => {
  const areas = await listAreas(c.env.DB);
  return c.html(<HomePage areas={areas} />);
});
