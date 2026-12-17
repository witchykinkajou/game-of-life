import { Hono } from "hono";
import { addDataRule, deleteDataRule, listDataRules } from "../db/data-rules";
import { listTrackers } from "../db/trackers";
import type { FormErrors } from "./branch-form";
import { emptyRuleValues, readRuleForm, RULE_MESSAGES, validateRule, type RuleValues } from "./data-rule-form";
import { DataRulesPage } from "../views/DataRulesPage";
import type { AppEnv } from "./refuse";

// Data rules (B-164): which calendar events and Strava workouts check in which
// tracker. Rule text is Rob's typing, so it travels only in a form body, never
// a URL, and nothing here logs it (privacy.md § Access, § Logs). A rule is
// deleted by its id.

export const dataRules = new Hono<AppEnv>();

async function page(db: D1Database, values: RuleValues, errors: FormErrors) {
  const [rules, trackers] = await Promise.all([listDataRules(db), listTrackers(db)]);
  return <DataRulesPage rules={rules} trackers={trackers} values={values} errors={errors} />;
}

dataRules.get("/data-rules", async (c) => c.html(await page(c.env.DB, emptyRuleValues(), {})));

dataRules.post("/data-rules", async (c) => {
  // No type argument: parseBody's generic is an unchecked cast (conventions.md).
  const values = readRuleForm(await c.req.parseBody());
  const result = validateRule(values);
  if (!result.ok) return c.html(await page(c.env.DB, values, result.errors), 422);
  const { saved } = await addDataRule(c.env.DB, result.rule, new Date());
  // The tracker went away between the page loading and the tap.
  if (!saved) return c.html(await page(c.env.DB, values, { tracker: RULE_MESSAGES.tracker }), 422);
  return c.redirect("/data-rules", 303);
});

dataRules.post("/data-rules/:id{[0-9]+}/delete", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isSafeInteger(id)) return c.notFound();
  const { deleted } = await deleteDataRule(c.env.DB, id);
  if (!deleted) return c.notFound();
  return c.redirect("/data-rules", 303);
});
