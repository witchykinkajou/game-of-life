import type { NewDataRule } from "../db/data-rules";
import { isDataSource } from "../game/data";
import { wholeNumber, type FormErrors } from "./branch-form";

// The add-rule form on the Data rules page (B-164): what was posted, and
// whether it makes a rule. The tracker comes from a list of the ones that
// exist, by id; the route checks it still exists when it saves.

export const RULE_FIELDS = ["source", "match", "minutes", "tracker"] as const;
export type RuleField = (typeof RULE_FIELDS)[number];
export type RuleValues = Record<RuleField, string>;

export const RULE_MESSAGES = {
  source: "Pick where the event comes from.",
  match: "Write the words to look for, or the workout type.",
  minutes: "Minutes is a whole number, 1 or more. Or leave it blank.",
  tracker: "Pick a tracker from the list.",
} as const;

export function emptyRuleValues(): RuleValues {
  return { source: "calendar", match: "", minutes: "", tracker: "" };
}

/** Reads a posted form. Anything that isn't a string reads as empty. */
export function readRuleForm(body: Record<string, unknown>): RuleValues {
  const values = emptyRuleValues();
  for (const field of RULE_FIELDS) {
    const value = body[field];
    values[field] = typeof value === "string" ? value.trim() : "";
  }
  return values;
}

export type ValidatedRule = { ok: true; rule: NewDataRule } | { ok: false; errors: FormErrors };

/** Checks the values. Whether the tracker still exists is the save's to check. */
export function validateRule(values: RuleValues): ValidatedRule {
  const errors: FormErrors = {};
  const source = values.source;
  if (!isDataSource(source)) errors["source"] = RULE_MESSAGES.source;
  if (values.match === "") errors["match"] = RULE_MESSAGES.match;
  let minMinutes: number | null = null;
  if (values.minutes !== "") {
    minMinutes = wholeNumber(values.minutes);
    if (minMinutes === null || minMinutes < 1) errors["minutes"] = RULE_MESSAGES.minutes;
  }
  const trackerId = wholeNumber(values.tracker);
  if (trackerId === null) errors["tracker"] = RULE_MESSAGES.tracker;
  if (Object.keys(errors).length > 0 || !isDataSource(source) || trackerId === null) return { ok: false, errors };
  return { ok: true, rule: { source, match: values.match, minMinutes, trackerId } };
}
