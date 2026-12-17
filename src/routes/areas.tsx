import { Hono } from "hono";
import { listAreas } from "../db/areas";
import { listBranchNames } from "../db/branches";
import { AreasPage } from "../views/AreasPage";

export const areas = new Hono<{ Bindings: Env }>();

// All areas, linked from the home screen until B-152's tree view replaces it.
areas.get("/areas", async (c) => {
  const [areaList, branchList] = await Promise.all([listAreas(c.env.DB), listBranchNames(c.env.DB)]);
  return c.html(<AreasPage areas={areaList} branches={branchList} />);
});
