import { Hono, type Context } from "hono";
import { getAreaBySlug } from "../db/areas";
import { createBranch, getBranch, removeBranch, saveBranchEdit, type Branch } from "../db/branches";
import { listTrackers } from "../db/trackers";
import { deleteBranch } from "../game/branches";
import { BranchForm } from "../views/BranchForm";
import { BranchPage } from "../views/BranchPage";
import { DeleteBranchPage } from "../views/DeleteBranchPage";
import { addLevel, emptyValues, readBranchForm, validateBranch, validateEdit, valuesFromBranch, type BranchValues, type FormErrors } from "./branch-form";

export const branches = new Hono<{ Bindings: Env }>();

type BranchContext = Context<{ Bindings: Env }>;

/** The branch named by `:id`, or null for an unknown or out-of-range id. */
async function branchOf(c: BranchContext): Promise<Branch | null> {
  const id = Number(c.req.param("id"));
  if (!Number.isSafeInteger(id)) return null;
  return getBranch(c.env.DB, id);
}

export const CHANGED_MESSAGE = "A level in this branch was started, shelved or finished since this page opened. Check it and save again.";

async function editForm(c: BranchContext, branch: Branch, values: BranchValues, errors: FormErrors, notice?: string) {
  const trackers = await listTrackers(c.env.DB);
  return <BranchForm area={branch.area} values={values} errors={errors} trackers={trackers} editing={branch} notice={notice} />;
}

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
  const branch = await branchOf(c);
  if (branch === null) return c.notFound();
  return c.html(<BranchPage branch={branch} />);
});

branches.get("/branches/:id{[0-9]+}/edit", async (c) => {
  const branch = await branchOf(c);
  if (branch === null) return c.notFound();
  return c.html(await editForm(c, branch, valuesFromBranch(branch), {}));
});

branches.post("/branches/:id{[0-9]+}/edit", async (c) => {
  const branch = await branchOf(c);
  if (branch === null) return c.notFound();
  // No type argument: parseBody's generic is an unchecked cast (conventions.md).
  const { values, intent } = readBranchForm(await c.req.parseBody());
  if (intent === "add-level") return c.html(await editForm(c, branch, addLevel(values), {}));
  const result = validateEdit(values, branch);
  if (!result.ok) return c.html(await editForm(c, branch, values, result.errors), 422);
  const { saved } = await saveBranchEdit(c.env.DB, result.edit, new Date());
  if (saved) return c.redirect(`/branches/${String(branch.id)}`, 303);
  // Lost to a start, shelve or finish elsewhere: the form again, from the branch as it is now.
  const now = await getBranch(c.env.DB, branch.id);
  if (now === null) return c.notFound();
  return c.html(await editForm(c, now, valuesFromBranch(now), {}, CHANGED_MESSAGE), 409);
});

branches.get("/branches/:id{[0-9]+}/delete", async (c) => {
  const branch = await branchOf(c);
  if (branch === null) return c.notFound();
  const decision = deleteBranch(
    branch.levels.map((level) => level.state),
    branch.area.mode === "full",
  );
  return c.html(<DeleteBranchPage branch={branch} refusal={decision.ok ? null : decision.message} />);
});

branches.post("/branches/:id{[0-9]+}/delete", async (c) => {
  const branch = await branchOf(c);
  if (branch === null) return c.notFound();
  const decision = deleteBranch(
    branch.levels.map((level) => level.state),
    branch.area.mode === "full",
  );
  if (decision.ok) {
    const { saved } = await removeBranch(c.env.DB, branch.id);
    if (saved) return c.redirect("/", 303);
  }
  // Refused, or a level was finished in the meantime: say why, from the branch as it is now.
  const now = await getBranch(c.env.DB, branch.id);
  if (now === null) return c.redirect("/", 303);
  const again = deleteBranch(
    now.levels.map((level) => level.state),
    now.area.mode === "full",
  );
  return c.html(<DeleteBranchPage branch={now} refusal={again.ok ? null : again.message} />, 409);
});
