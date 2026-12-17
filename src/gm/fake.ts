import type { Transport } from "./client";

// A stand-in for the Messages API (B-157), so vitest and Playwright never call
// Claude (PROJECT.md § Gate). Used only when the Worker's GAME_MASTER var is
// "fake", which only vitest.config.ts and the e2e server set. It answers from
// the goal's words, with plain made-up drafts:
//   a goal with "healthier"  asks a sharpening question, until it's answered
//   a goal with "no answer"  gets an API error
//   a goal with "unfit"      gets drafts that never pass the form's checks
//   a goal with "second try" gets one draft that fails, then one that passes
//   any other goal           gets a draft, with XP even in an effort area

type Level = {
  title: string;
  finish_line: string;
  verb: string;
  flag: string;
  tracker: string;
  count: number | null;
  counted: "rolling" | "total";
  window_days: number | null;
  xp: number | null;
};

function level(title: string, finish: string, verb: string, xp: number, target?: [string, number, "rolling" | "total", number | null]): Level {
  return {
    title,
    finish_line: finish,
    verb,
    flag: "",
    tracker: target?.[0] ?? "",
    count: target?.[1] ?? null,
    counted: target?.[2] ?? "rolling",
    window_days: target?.[3] ?? null,
    xp,
  };
}

function fullLevels(goal: string): Level[] {
  return [
    level("Brisk walk after dinner", "Walked briskly after dinner, 3 of the last 7 days", "Walk three times a week", 20, ["Brisk walk", 3, "rolling", 7]),
    level("Jog a mile", "Jogged a mile without stopping", "Jog a mile", 40),
    level(goal, `${goal}: done`, goal, 150),
  ];
}

function effortLevels(goal: string): Level[] {
  return [
    level("Quiet reading in the morning", "Read quietly 10 minutes, 5 of the last 7 days", "Read most mornings", 20, ["Quiet reading", 5, "rolling", 7]),
    level("Finish a 30-day reading plan", "Finished every day of a 30-day reading plan", "Keep a reading plan", 80),
    level(goal, `Went to ${goal.toLowerCase()} 4 times`, goal, 150, ["Went to the group", 4, "total", null]),
  ];
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_fake" } });
}

function message(reply: unknown): Response {
  return json({
    id: "msg_fake",
    type: "message",
    role: "assistant",
    model: "fake",
    content: [{ type: "text", text: JSON.stringify(reply) }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? { ...value } : {};
}

/** The request's system prompt, first user message, and how many messages it has. */
function readRequest(body: unknown): { system: string; first: string; turns: number } {
  const request = record(typeof body === "string" ? JSON.parse(body) : null);
  const messages: unknown[] = Array.isArray(request["messages"]) ? request["messages"] : [];
  const first = record(messages[0])["content"];
  const system = request["system"];
  return { system: typeof system === "string" ? system : "", first: typeof first === "string" ? first : "", turns: messages.length };
}

function field(prompt: string, label: string): string {
  const value = new RegExp(`^${label}: (.*)$`, "m").exec(prompt)?.[1] ?? "";
  return value === "(left blank)" ? "" : value;
}

export const fakeTransport: Transport = (_input, init) => {
  const { system, first, turns } = readRequest(init?.body);
  const goal = field(first, "Goal");
  const deadline = field(first, "Deadline");
  const lower = goal.toLowerCase();
  if (lower.includes("no answer")) {
    return Promise.resolve(json({ type: "error", error: { type: "invalid_request_error", message: "fake error" } }, 400));
  }
  if (lower.includes("healthier") && field(first, "My answer") === "") {
    return Promise.resolve(message({ kind: "sharpen", question: "What would being healthier look like by spring?", note: "", branch: null }));
  }
  const effort = system.includes("effort-only area");
  // A first level with no finish line fails the form's checks.
  const broken = lower.includes("unfit") || (lower.includes("second try") && turns === 1);
  const levels = (effort ? effortLevels(goal) : fullLevels(goal)).map((l, i) => (broken && i === 0 ? { ...l, finish_line: "" } : l));
  const note = deadline === "" ? "" : "That deadline is tight from where you're starting. This draft is the realistic path.";
  return Promise.resolve(message({ kind: "draft", question: "", note, branch: { name: goal, goal, deadline, levels } }));
};
