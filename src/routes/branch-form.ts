import { startedKey, type Branch, type BranchEdit, type EditedLevel, type NewBranch, type NewLevel } from "../db/branches";
import { trackerSlug } from "../db/trackers";
import type { AreaMode } from "../game/areas";
import { editedStates, isStarted } from "../game/branches";
import { isLocalDate } from "../game/dates";
import { initialStates, type NodeState } from "../game/nodes";
import { checkTarget, type Target } from "../game/targets";

// The add-branch and edit-branch forms: what was posted, and whether it makes
// a branch. Field names are flat (`title-0`, `count-2`): Hono turns names
// ending in [] or containing dots into arrays and objects. On the edit form,
// `id-N` names the level a row edits (none for a new row) and `remove-N`
// removes a level nobody has started.

export const START_ROWS = 3;
export const MAX_ROWS = 20;

export const LEVEL_FIELDS = ["title", "finish", "tracker", "count", "kind", "window", "reward", "xp"] as const;
export type LevelField = (typeof LEVEL_FIELDS)[number];
export type LevelValues = Record<LevelField, string> & {
  /** The level this row edits, or null for a new row. Only the edit form posts one. */
  id: number | null;
  remove: boolean;
};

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
  keepOne: "Keep at least one level.",
  deadline: "Pick a date, or leave it blank.",
  title: "Give this level a title.",
  finish: "Write this level's finish line.",
  tracker: "Name the tracker this level counts.",
  trackerSlug: "Use a letter or a number in the tracker name.",
  kind: "Pick how this target counts.",
  xp: "XP is a whole number, 1 or more.",
} as const;

function emptyLevel(): LevelValues {
  return { title: "", finish: "", tracker: "", count: "", kind: "rolling", window: "", reward: "", xp: "", id: null, remove: false };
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
    level.id = wholeNumber(text(`id-${String(i)}`));
    level.remove = text(`remove-${String(i)}`) === "yes";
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

/** The edit form's values: the branch as saved, one row per level. */
export function valuesFromBranch(branch: Branch): BranchValues {
  return {
    name: branch.name,
    goal: branch.goal ?? "",
    reward: branch.reward ?? "",
    deadline: branch.deadline ?? "",
    levels: branch.levels.map((level): LevelValues => {
      const { target } = level;
      return {
        ...emptyLevel(),
        id: level.id,
        title: level.title,
        finish: level.finishLine,
        tracker: target?.tracker.label ?? "",
        count: target === null ? "" : String(target.count),
        kind: target?.kind ?? "rolling",
        window: target?.kind === "rolling" ? String(target.windowDays) : "",
        reward: level.reward ?? "",
        xp: level.xp === null ? "" : String(level.xp),
      };
    }),
  };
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

/** Checks one row of levels: title, finish line, target, reward, and XP in a full area. */
function readLevel(level: LevelValues, i: number, scored: boolean, errors: FormErrors): Omit<NewLevel, "state"> {
  if (level.title === "") errors[`title-${String(i)}`] = MESSAGES.title;
  if (level.finish === "") errors[`finish-${String(i)}`] = MESSAGES.finish;
  const target = readTarget(level, i, errors);
  let xp: number | null = null;
  if (scored) {
    xp = wholeNumber(level.xp);
    if (xp === null || xp < 1) errors[`xp-${String(i)}`] = MESSAGES.xp;
  }
  return { title: level.title, finishLine: level.finish, target, xp, reward: level.reward === "" ? null : level.reward };
}

function readBranchFields(values: BranchValues, errors: FormErrors): void {
  if (values.name === "") errors["name"] = MESSAGES.name;
  if (values.deadline !== "" && !isLocalDate(values.deadline)) errors["deadline"] = MESSAGES.deadline;
}

function orNull(text: string): string | null {
  return text === "" ? null : text;
}

export type Validated = { ok: true; branch: NewBranch } | { ok: false; errors: FormErrors };

/** Checks the values against the area. Only a `full` area stores XP (invariant 1). */
export function validateBranch(values: BranchValues, area: { id: number; mode: AreaMode }): Validated {
  const errors: FormErrors = {};
  readBranchFields(values, errors);
  const scored = area.mode === "full";
  const levels: Omit<NewLevel, "state">[] = [];
  values.levels.forEach((level, i) => {
    if (isEmptyRow(level)) return;
    levels.push(readLevel(level, i, scored, errors));
  });
  if (levels.length === 0) errors["levels"] = MESSAGES.levels;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const states = initialStates(levels.length);
  return {
    ok: true,
    branch: {
      areaId: area.id,
      name: values.name,
      goal: orNull(values.goal),
      reward: orNull(values.reward),
      deadline: orNull(values.deadline),
      levels: levels.map((level, i) => ({ ...level, state: states[i] ?? "locked" })),
    },
  };
}

export type ValidatedEdit = { ok: true; edit: BranchEdit } | { ok: false; errors: FormErrors };

/** A level as the edit leaves it, and its saved state if it was started (null otherwise). */
type Draft = { level: EditedLevel; state: NodeState | null };

/**
 * Checks an edit against the branch as saved (game-rules.md § Editing a
 * branch). The saved branch decides what each row may change: a started
 * level takes only a new title, finish line and reward, and stays; a level
 * nobody has started takes everything and can be removed. A row naming a
 * level not in this branch is ignored, and a level with no row is kept as it
 * is. New rows go after the last level.
 */
export function validateEdit(values: BranchValues, branch: Branch): ValidatedEdit {
  const errors: FormErrors = {};
  readBranchFields(values, errors);
  const scored = branch.area.mode === "full";

  const rowOf = new Map<number, number>();
  values.levels.forEach((level, i) => {
    if (level.id !== null && !rowOf.has(level.id)) rowOf.set(level.id, i);
  });

  const drafts: Draft[] = [];
  const removed: number[] = [];
  for (const saved of branch.levels) {
    const i = rowOf.get(saved.id);
    const row = i === undefined ? undefined : values.levels[i];
    if (isStarted(saved.state)) {
      let { title, finishLine, reward } = saved;
      if (row !== undefined && i !== undefined) {
        if (row.title === "") errors[`title-${String(i)}`] = MESSAGES.title;
        if (row.finish === "") errors[`finish-${String(i)}`] = MESSAGES.finish;
        ({ title } = row);
        finishLine = row.finish;
        reward = orNull(row.reward);
      }
      drafts.push({ level: { started: true, id: saved.id, title, finishLine, reward }, state: saved.state });
      continue;
    }
    if (row?.remove === true) {
      removed.push(saved.id);
      continue;
    }
    const level: Omit<NewLevel, "state"> =
      row === undefined || i === undefined
        ? {
            title: saved.title,
            finishLine: saved.finishLine,
            target: saved.target === null ? null : { ...saved.target, trackerLabel: saved.target.tracker.label },
            xp: scored ? saved.xp : null,
            reward: saved.reward,
          }
        : readLevel(row, i, scored, errors);
    drafts.push({ level: { started: false, id: saved.id, ...level, state: "locked" }, state: null });
  }
  values.levels.forEach((row, i) => {
    if (row.id !== null || isEmptyRow(row)) return;
    drafts.push({ level: { started: false, id: null, ...readLevel(row, i, scored, errors), state: "locked" }, state: null });
  });
  if (drafts.length === 0) errors["levels"] = MESSAGES.keepOne;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const states = editedStates(drafts.map((draft) => draft.state));
  return {
    ok: true,
    edit: {
      id: branch.id,
      name: values.name,
      goal: orNull(values.goal),
      reward: orNull(values.reward),
      deadline: orNull(values.deadline),
      startedKey: startedKey(branch.levels),
      removed,
      levels: drafts.map(({ level }, index) => (level.started ? level : { ...level, state: states[index] ?? "locked" })),
    },
  };
}
