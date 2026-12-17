import { afterEach, describe, expect, it, vi } from "vitest";
import { draftBranch, type Transport } from "../../src/gm/client";
import { fakeTransport } from "../../src/gm/fake";
import type { GoalInput } from "../../src/gm/prompt";

const full = { id: 1, mode: "full" as const };
const effort = { id: 2, mode: "effort" as const };

function input(goal: string, mode: GoalInput["area"]["mode"] = "full", extra: Partial<GoalInput> = {}): GoalInput {
  return {
    area: { name: mode === "full" ? "Physical health" : "Faith and spirituality", mode },
    goal,
    now: "",
    deadline: "",
    obstacles: "",
    question: "",
    answer: "",
    branchNames: [],
    today: "2027-01-02",
    ...extra,
  };
}

/** The fake, recording each request body it gets. */
function recording(): { transport: Transport; bodies: Record<string, unknown>[] } {
  const bodies: Record<string, unknown>[] = [];
  const transport: Transport = (url, init) => {
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    if (typeof body === "object" && body !== null) bodies.push({ ...body });
    return fakeTransport(url, init);
  };
  return { transport, bodies };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("draftBranch", () => {
  it("returns a draft that passes the hand form's checks, asking with the model, schema and system prompt", async () => {
    const { transport, bodies } = recording();
    const outcome = await draftBranch(transport, "made-up", input("Run a 5K"), full);
    expect(outcome.kind).toBe("draft");
    expect(bodies).toHaveLength(1);
    const body = bodies[0] ?? {};
    expect(body["model"]).toBe("claude-sonnet-5-5");
    expect(JSON.stringify(body["output_config"])).toContain("json_schema");
    expect(String(body["system"])).toContain("The goal is the last level");
  });

  it("effort areas are never scored: a draft for an effort area carries no XP", async () => {
    const outcome = await draftBranch(fakeTransport, "made-up", input("Join a small group", "effort"), effort);
    if (outcome.kind !== "draft") throw new Error(outcome.kind);
    expect(outcome.values.levels.every((l) => l.xp === "")).toBe(true);
  });

  it("a draft that fails the form's checks gets one retry, which can pass", async () => {
    const { transport, bodies } = recording();
    const outcome = await draftBranch(transport, "made-up", input("Second try at a 5K"), full);
    expect(outcome.kind).toBe("draft");
    expect(bodies).toHaveLength(2);
    const retry = JSON.stringify(bodies[1]?.["messages"]);
    expect(retry).toContain("Level 1: Write this level's finish line.");
  });

  it("two drafts that fail the form's checks give up: invalid", async () => {
    const { transport, bodies } = recording();
    expect(await draftBranch(transport, "made-up", input("Unfit goal"), full)).toEqual({ kind: "invalid" });
    expect(bodies).toHaveLength(2);
  });

  it("a vague goal gets the sharpening question instead of a draft", async () => {
    const outcome = await draftBranch(fakeTransport, "made-up", input("Be healthier"), full);
    expect(outcome).toEqual({ kind: "sharpen", question: "What would being healthier look like by spring?" });
  });

  it("an API error is an error, and the log has no goal or message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await draftBranch(fakeTransport, "made-up", input("Get no answer"), full)).toEqual({ kind: "error" });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain("no answer");
    expect(logged).not.toContain("fake error");
    expect(logged).toContain("game master failed");
  });

  it("a network failure is an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const down: Transport = () => Promise.reject(new TypeError("network down"));
    expect(await draftBranch(down, "made-up", input("Run a 5K"), full)).toEqual({ kind: "error" });
  });

  it("a refusal is an error", async () => {
    const refusal: Transport = () =>
      Promise.resolve(
        Response.json({ id: "m", type: "message", role: "assistant", model: "fake", content: [], stop_reason: "refusal", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }),
      );
    expect(await draftBranch(refusal, "made-up", input("Run a 5K"), full)).toEqual({ kind: "error" });
  });
});
