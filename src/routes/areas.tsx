import { Hono } from "hono";
import { listAreas } from "../db/areas";
import { AreasPage } from "../views/AreasPage";

export const areas = new Hono<{ Bindings: Env }>();

// All areas, linked from the home screen until B-152's tree view replaces it.
areas.get("/areas", async (c) => {
  return c.html(<AreasPage areas={await listAreas(c.env.DB)} />);
});
