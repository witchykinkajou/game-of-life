import { Hono } from "hono";
import { getAreaBySlug } from "../db/areas";
import { createBranch, getBranch } from "../db/branches";
import { listTrackers } from "../db/trackers";
import { BranchForm } from "../views/BranchForm";
import { BranchPage } from "../views/BranchPage";
import { addLevel, emptyValues, readBranchForm, validateBranch } from "./branch-form";

export const branches = new Hono<{ Bindings: Env }>();

branches.get("/areas/:slug/branches/new", async (c) => {
  const area = await getAreaBySlug(c.env.DB, c.req.param("slug"));
  if (area === null) return c.notFound();
  const trackers = await listTrackers(c.env.DB);
  return c.html(<BranchForm area={area} values={emptyValues()} errors={{}} trackers={trackers} />);
});

branches.post("/areas/:slug/branches", async (c) => {
  const area = await getAreaBySlug(c.env.DB, c.req.param("slug"));
  if (area === null) return c.notFound();
  // No type argument: parseBody's generic is an unchecked cast (conventions.md).
  const { values, intent } = readBranchForm(await c.req.parseBody());
  if (intent === "add-level") {
    const trackers = await listTrackers(c.env.DB);
    return c.html(<BranchForm area={area} values={addLevel(values)} errors={{}} trackers={trackers} />);
  }
  const result = validateBranch(values, area);
  if (!result.ok) {
    const trackers = await listTrackers(c.env.DB);
    return c.html(<BranchForm area={area} values={values} errors={result.errors} trackers={trackers} />, 422);
  }
  const id = await createBranch(c.env.DB, result.branch, new Date());
  return c.redirect(`/branches/${String(id)}`, 303);
});

branches.get("/branches/:id{[0-9]+}", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isSafeInteger(id)) return c.notFound();
  const branch = await getBranch(c.env.DB, id);
  if (branch === null) return c.notFound();
  return c.html(<BranchPage branch={branch} />);
});
