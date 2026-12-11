import type { NewBranch, NewLevel } from "../db/branches";
import { trackerSlug } from "../db/trackers";
import type { AreaMode } from "../game/areas";
import { isLocalDate } from "../game/dates";
import { initialStates } from "../game/nodes";
import { checkTarget, type Target } from "../game/targets";

// The add-branch form: what was posted, and whether it makes a branch.
// Field names are flat (`title-0`, `count-2`): Hono turns names ending in []
// or containing dots into arrays and objects.

export const START_ROWS = 3;
export const MAX_ROWS = 20;

export const LEVEL_FIELDS = ["title", "finish", "tracker", "count", "kind", "window", "reward", "xp"] as const;
export type LevelField = (typeof LEVEL_FIELDS)[number];
export type LevelValues = Record<LevelField, string>;

export type BranchValues = {
  name: string;
  goal: string;
  reward: string;
  deadline: string;
  levels: LevelValues[];
};

/** Messages keyed by field name (`name`, `levels`, `title-0`, ...). */
export type FormErrors = Partial<Record<string, string>>;

export const MESSAGES = {
  name: "Give the branch a name.",
  levels: "Add at least one level.",
  deadline: "Pick a date, or leave it blank.",
  title: "Give this level a title.",
  finish: "Write this level's finish line.",
  tracker: "Name the tracker this level counts.",
  trackerSlug: "Use a letter or a number in the tracker name.",
  kind: "Pick how this target counts.",
  xp: "XP is a whole number, 1 or more.",
} as const;

function emptyLevel(): LevelValues {
  return { title: "", finish: "", tracker: "", count: "", kind: "rolling", window: "", reward: "", xp: "" };
}

export function emptyValues(): BranchValues {
  return { name: "", goal: "", reward: "", deadline: "", levels: Array.from({ length: START_ROWS }, emptyLevel) };
}

/** A whole number written in digits, or null. Refuses anything past the safe integer range. */
export function wholeNumber(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

/** Reads a posted form. Anything that isn't a string (a file, a repeated field) reads as empty. */
export function readBranchForm(body: Record<string, unknown>): { values: BranchValues; intent: "save" | "add-level" } {
  const text = (key: string): string => {
    const value = body[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const posted = wholeNumber(text("rows"));
  const rows = posted === null ? START_ROWS : Math.min(Math.max(posted, 1), MAX_ROWS);
  const levels = Array.from({ length: rows }, (_, i): LevelValues => {
    const level = emptyLevel();
    for (const field of LEVEL_FIELDS) level[field] = text(`${field}-${String(i)}`);
    if (level.kind === "") level.kind = "rolling";
    return level;
  });
  return {
    values: { name: text("name"), goal: text("goal"), reward: text("reward"), deadline: text("deadline"), levels },
    intent: text("intent") === "add-level" ? "add-level" : "save",
  };
}

/** The same values with one more empty row, up to MAX_ROWS. */
export function addLevel(values: BranchValues): BranchValues {
  if (values.levels.length >= MAX_ROWS) return values;
  return { ...values, levels: [...values.levels, emptyLevel()] };
}

function isEmptyRow(level: LevelValues): boolean {
  // The kind select always posts a value, so it doesn't count as filled in.
  return LEVEL_FIELDS.every((field) => field === "kind" || level[field] === "");
}

function targetMessage(target: Target): string | null {
  const check = checkTarget(target);
  return check.ok ? null : check.message;
}

/** The level's target, or null; adds a message to `errors` for each field that's wrong. */
function readTarget(level: LevelValues, i: number, errors: FormErrors): NewLevel["target"] {
  const key = (field: LevelField): string => `${field}-${String(i)}`;
  const rolling = level.kind === "rolling";
  if (level.tracker === "" && level.count === "" && (!rolling || level.window === "")) return null;

  let ok = true;
  if (level.kind !== "rolling" && level.kind !== "total") {
    errors[key("kind")] = MESSAGES.kind;
    ok = false;
  }
  if (level.tracker === "") {
    errors[key("tracker")] = MESSAGES.tracker;
    ok = false;
  } else if (trackerSlug(level.tracker) === "") {
    errors[key("tracker")] = MESSAGES.trackerSlug;
    ok = false;
  }
  const count = wholeNumber(level.count) ?? 0;
  const countMessage = targetMessage({ kind: "total", count });
  if (countMessage !== null) {
    errors[key("count")] = countMessage;
    ok = false;
  }
  if (!rolling) return ok ? { kind: "total", count, trackerLabel: level.tracker } : null;

  const windowDays = wholeNumber(level.window) ?? 0;
  const windowMessage = targetMessage({ kind: "rolling", count: 1, windowDays });
  if (windowMessage !== null) {
    errors[key("window")] = windowMessage;
    ok = false;
  }
  if (!ok) return null;
  const target: Target = { kind: "rolling", count, windowDays };
  const overWindow = targetMessage(target);
  if (overWindow !== null) {
    errors[key("count")] = overWindow;
    return null;
  }
  return { ...target, trackerLabel: level.tracker };
}

export type Validated = { ok: true; branch: NewBranch } | { ok: false; errors: FormErrors };

/** Checks the values against the area. Only a `full` area stores XP (invariant 1). */
export function validateBranch(values: BranchValues, area: { id: number; mode: AreaMode }): Validated {
  const errors: FormErrors = {};
  if (values.name === "") errors["name"] = MESSAGES.name;
  if (values.deadline !== "" && !isLocalDate(values.deadline)) errors["deadline"] = MESSAGES.deadline;

  const scored = area.mode === "full";
  const levels: Omit<NewLevel, "state">[] = [];
  values.levels.forEach((level, i) => {
    if (isEmptyRow(level)) return;
    if (level.title === "") errors[`title-${String(i)}`] = MESSAGES.title;
    if (level.finish === "") errors[`finish-${String(i)}`] = MESSAGES.finish;
    const target = readTarget(level, i, errors);
    let xp: number | null = null;
    if (scored) {
      xp = wholeNumber(level.xp);
      if (xp === null || xp < 1) errors[`xp-${String(i)}`] = MESSAGES.xp;
    }
    levels.push({ title: level.title, finishLine: level.finish, target, xp, reward: level.reward === "" ? null : level.reward });
  });
  if (levels.length === 0) errors["levels"] = MESSAGES.levels;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const states = initialStates(levels.length);
  return {
    ok: true,
    branch: {
      areaId: area.id,
      name: values.name,
      goal: values.goal === "" ? null : values.goal,
      reward: values.reward === "" ? null : values.reward,
      deadline: values.deadline === "" ? null : values.deadline,
      levels: levels.map((level, i) => ({ ...level, state: states[i] ?? "locked" })),
    },
  };
}
