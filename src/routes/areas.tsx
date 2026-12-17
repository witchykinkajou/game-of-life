import { Hono } from "hono";
import { listAreas } from "../db/areas";
import { AreasPage } from "../views/AreasPage";

export const areas = new Hono<{ Bindings: Env }>();

// All areas: the area list, opened by Add a branch on an empty home screen. The tree (B-152) is the main way in.
areas.get("/areas", async (c) => {
  return c.html(<AreasPage areas={await listAreas(c.env.DB)} />);
});
