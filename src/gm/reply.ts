import { isScored, type AreaMode } from "../game/areas";
import { MAX_ROWS, type BranchValues, type LevelValues } from "../routes/branch-form";

// The game master's reply (B-157): the JSON schema it must answer in, and the
// reading of that answer into the add-branch form's values. Pure: no I/O.

const nullableInteger = { anyOf: [{ type: "integer" }, { type: "null" }] };

const LEVEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "finish_line", "verb", "flag", "tracker", "count", "counted", "window_days", "xp"],
  properties: {
    title: { type: "string", description: "Short level title." },
    finish_line: { type: "string", description: "One checkable sentence: what's true when the level is done." },
    verb: { type: "string", description: "What the player can do once it's done, in a few words." },
    flag: { type: "string", description: "Why the level fails the verb test, in one sentence, or empty." },
    tracker: { type: "string", description: "The daily check-in this level counts, like 'Walked 20 minutes', or empty." },
    count: { ...nullableInteger, description: "How many check-ins the target needs, or null with no tracker." },
    counted: { type: "string", enum: ["rolling", "total"], description: "rolling: of the last window_days days. total: in total." },
    window_days: { ...nullableInteger, description: "Days a rolling target counts over, or null." },
    xp: { ...nullableInteger, description: "XP in a full-game area, null in an effort-only area." },
  },
};

const BRANCH_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "goal", "deadline", "levels"],
  properties: {
    name: { type: "string", description: "Short branch name." },
    goal: { type: "string", description: "The player's goal, in their words." },
    deadline: { type: "string", description: "The player's deadline as YYYY-MM-DD, or empty." },
    levels: { type: "array", items: LEVEL_SCHEMA, description: "In order. The last level is the goal." },
  },
};

/** The structured output the game master must answer in. */
export const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "question", "note", "branch"],
  properties: {
    kind: { type: "string", enum: ["draft", "sharpen"] },
    question: { type: "string", description: "kind sharpen: the one question to ask. kind draft: empty." },
    note: { type: "string", description: "One or two plain sentences for the player, such as a deadline that isn't realistic, or empty." },
    branch: { anyOf: [BRANCH_SCHEMA, { type: "null" }] },
  },
};

/** A level's verb line, shown above the drafted form. */
export type VerbLine = { verb: string; flag: string };

export type Reply =
  | { kind: "draft"; values: BranchValues; note: string; verbs: VerbLine[] }
  | { kind: "sharpen"; question: string }
  | { kind: "unreadable" };

const UNREADABLE: Reply = { kind: "unreadable" };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** A whole number as the form would hold it, or "" for anything else. */
function digits(value: unknown): string {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? String(value) : "";
}

function readLevel(value: unknown, scored: boolean): { level: LevelValues; verb: VerbLine } | null {
  const raw = record(value);
  if (raw === null) return null;
  const level: LevelValues = {
    title: text(raw["title"]),
    finish: text(raw["finish_line"]),
    tracker: text(raw["tracker"]),
    count: digits(raw["count"]),
    kind: raw["counted"] === "total" ? "total" : "rolling",
    window: digits(raw["window_days"]),
    // Rob picks rewards himself (out of scope for the game master).
    reward: "",
    // An effort or undecided area never carries XP, whatever the draft says (invariant 1).
    xp: scored ? digits(raw["xp"]) : "",
  };
  return { level, verb: { verb: text(raw["verb"]), flag: text(raw["flag"]) } };
}

/**
 * Reads the game master's JSON text into the add-branch form's values. Anything
 * that isn't the agreed shape is `unreadable`. XP is dropped outside a full area.
 */
export function readReply(json: string, mode: AreaMode): Reply {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return UNREADABLE;
  }
  const reply = record(parsed);
  if (reply === null) return UNREADABLE;
  if (reply["kind"] === "sharpen") {
    const question = text(reply["question"]);
    return question === "" ? UNREADABLE : { kind: "sharpen", question };
  }
  if (reply["kind"] !== "draft") return UNREADABLE;
  const branch = record(reply["branch"]);
  const rawLevels = branch?.["levels"];
  if (branch === null || !Array.isArray(rawLevels) || rawLevels.length === 0 || rawLevels.length > MAX_ROWS) return UNREADABLE;

  const scored = isScored(mode);
  const levels: LevelValues[] = [];
  const verbs: VerbLine[] = [];
  for (const raw of rawLevels) {
    const read = readLevel(raw, scored);
    if (read === null) return UNREADABLE;
    levels.push(read.level);
    verbs.push(read.verb);
  }
  return {
    kind: "draft",
    values: { name: text(branch["name"]), goal: text(branch["goal"]), reward: "", deadline: text(branch["deadline"]), levels },
    note: text(reply["note"]),
    verbs,
  };
}
