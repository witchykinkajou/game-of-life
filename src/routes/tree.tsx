import { Hono } from "hono";
import { getAreaBySlug } from "../db/areas";
import { listAreaSummaries, listBranchesInArea } from "../db/tree";
import { AreaPage } from "../views/AreaPage";
import { TreePage } from "../views/TreePage";

// The tree view (B-152). Read-only: nothing here changes state.
export const tree = new Hono<{ Bindings: Env }>();

tree.get("/tree", async (c) => {
  const summaries = await listAreaSummaries(c.env.DB);
  return c.html(<TreePage summaries={summaries} />);
});

tree.get("/areas/:slug", async (c) => {
  const area = await getAreaBySlug(c.env.DB, c.req.param("slug"));
  if (area === null) return c.notFound();
  const branches = await listBranchesInArea(c.env.DB, area.id);
  return c.html(<AreaPage area={area} branches={branches} />);
});
