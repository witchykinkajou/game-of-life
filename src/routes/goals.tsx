import { Hono } from "hono";
import { getAreaBySlug, type Area } from "../db/areas";
import { listTrackers } from "../db/trackers";
import { listBranchesInArea } from "../db/tree";
import { isScored } from "../game/areas";
import { isLocalDate, localDate } from "../game/dates";
import { draftBranch, type Transport } from "../gm/client";
import { fakeTransport } from "../gm/fake";
import type { GoalInput } from "../gm/prompt";
import { BranchForm } from "../views/BranchForm";
import { emptyGoal, GoalPage, type GoalValues } from "../views/GoalPage";
import { emptyValues, type FormErrors } from "./branch-form";
import type { AppEnv } from "./refuse";

// Goal to branch (B-157): the goal page, then the game master's draft in the
// add-branch form. Nothing is saved here: Save posts to POST /areas/:slug/branches
// like a hand-made branch. Nothing here logs the goal or the answers
// (privacy.md § Logs, § Claude API).

export const NO_ANSWER = "The game master didn't answer. Try again, or add the branch by hand.";
export const DID_NOT_FIT = "The game master's draft didn't fit the form, so here's the empty one. Add the branch by hand.";
const MESSAGES = {
  goal: "Write the goal.",
  deadline: "Pick a date, or leave it blank.",
  answer: "Answer the question, or change the goal.",
} as const;

/** The env the game master reads. ANTHROPIC_API_KEY is required, so Env always matches it. */
type GameMasterEnv = { ANTHROPIC_API_KEY: unknown; GAME_MASTER?: unknown };

/** The key, or null when it's missing or empty. */
function apiKey(env: GameMasterEnv): string | null {
  const key = env.ANTHROPIC_API_KEY;
  return typeof key === "string" && key !== "" ? key : null;
}

/** The fake only when vitest or the e2e server says so (GAME_MASTER=fake). Otherwise Claude. */
function transport(env: GameMasterEnv): Transport {
  return env.GAME_MASTER === "fake" ? fakeTransport : (input, init) => fetch(input, init);
}

function readGoal(body: Record<string, unknown>): GoalValues {
  const text = (key: keyof GoalValues): string => {
    const value = body[key];
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    goal: text("goal"),
    now: text("now"),
    deadline: text("deadline"),
    obstacles: text("obstacles"),
    question: text("question"),
    answer: text("answer"),
  };
}

function checkGoal(values: GoalValues): FormErrors {
  const errors: FormErrors = {};
  if (values.goal === "") errors["goal"] = MESSAGES.goal;
  if (values.deadline !== "" && !isLocalDate(values.deadline)) errors["deadline"] = MESSAGES.deadline;
  if (values.question !== "" && values.answer === "") errors["answer"] = MESSAGES.answer;
  return errors;
}

/**
 * Everything the game master is sent (privacy.md § Claude API). An effort or
 * undecided area sends only what Rob typed on the goal page, so no branch names.
 */
export async function goalInput(db: D1Database, area: Area, values: GoalValues, today: string): Promise<GoalInput> {
  const branchNames = isScored(area.mode) ? (await listBranchesInArea(db, area.id)).map((b) => b.name) : [];
  return { area: { name: area.name, mode: area.mode }, ...values, branchNames, today };
}

export const goals = new Hono<AppEnv>();

goals.get("/areas/:slug/goals/new", async (c) => {
  const area = await getAreaBySlug(c.env.DB, c.req.param("slug"));
  if (area === null) return c.notFound();
  return c.html(<GoalPage area={area} values={emptyGoal()} errors={{}} />);
});

goals.post("/areas/:slug/goals", async (c) => {
  const area = await getAreaBySlug(c.env.DB, c.req.param("slug"));
  if (area === null) return c.notFound();
  // No type argument: parseBody's generic is an unchecked cast (conventions.md).
  const values = readGoal(await c.req.parseBody());
  const errors = checkGoal(values);
  if (Object.keys(errors).length > 0) return c.html(<GoalPage area={area} values={values} errors={errors} />, 422);

  const key = apiKey(c.env);
  if (key === null) return c.html(<GoalPage area={area} values={values} errors={{}} failure={NO_ANSWER} />, 503);

  const input = await goalInput(c.env.DB, area, values, localDate(new Date()));
  const outcome = await draftBranch(transport(c.env), key, input, area);

  if (outcome.kind === "error") return c.html(<GoalPage area={area} values={values} errors={{}} failure={NO_ANSWER} />, 502);
  if (outcome.kind === "sharpen") {
    return c.html(<GoalPage area={area} values={{ ...values, question: outcome.question, answer: "" }} errors={{}} />);
  }
  const trackers = await listTrackers(c.env.DB);
  if (outcome.kind === "invalid") {
    return c.html(<BranchForm area={area} values={emptyValues()} errors={{}} trackers={trackers} notice={DID_NOT_FIT} />);
  }
  return c.html(
    <BranchForm area={area} values={outcome.values} errors={{}} trackers={trackers} draft={{ note: outcome.note, verbs: outcome.verbs }} />,
  );
});
