import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessage, BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { GAME_MASTER_EFFORT, GAME_MASTER_MAX_TOKENS, GAME_MASTER_MODEL } from "../game/config";
import { validateBranch, type FormErrors } from "../routes/branch-form";
import { retryPrompt, systemPrompt, userPrompt, type GoalInput } from "./prompt";
import { readReply, REPLY_SCHEMA, type Reply } from "./reply";

// The game master client (B-157): one Messages API call through the official
// SDK, with the HTTP transport injected. The Worker passes the real fetch; tests
// and the e2e server pass the fake in fake.ts, so no test ever calls Claude.

/** The HTTP transport: the global fetch, or a fake with the same shape. */
export type Transport = typeof fetch;

export type Outcome =
  | Extract<Reply, { kind: "draft" }>
  | Extract<Reply, { kind: "sharpen" }>
  /** Two drafts in a row failed the add-branch form's checks. */
  | { kind: "invalid" }
  /** No answer: a network or API error, or a refusal. */
  | { kind: "error" };

type Area = { id: number; mode: GoalInput["area"]["mode"] };

// Level fields are keyed `title-0`; the retry message names the level instead.
function problems(errors: FormErrors): string[] {
  return Object.entries(errors).map(([field, message]) => {
    const row = /-(\d+)$/.exec(field)?.[1];
    return row === undefined ? `${field}: ${message ?? ""}` : `Level ${String(Number(row) + 1)}: ${message ?? ""}`;
  });
}

function replyText(message: BetaMessage): string | null {
  if (message.stop_reason !== "end_turn") return null;
  const block = message.content.find((b) => b.type === "text");
  return block?.type === "text" ? block.text : null;
}

/** privacy.md § Logs: the error's name and status only, never the goal, the answers or the message. */
function logFailure(error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  const status: unknown = error instanceof Anthropic.APIError ? error.status : null;
  console.error(JSON.stringify({ message: "game master failed", error: name, status: typeof status === "number" ? status : null }));
}

export async function draftBranch(transport: Transport, apiKey: string, input: GoalInput, area: Area): Promise<Outcome> {
  const client = new Anthropic({ apiKey, fetch: transport, maxRetries: 1, timeout: 90_000 });
  const system = systemPrompt(input.area.mode);
  const messages: BetaMessageParam[] = [{ role: "user", content: userPrompt(input) }];

  try {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const message = await client.beta.messages.create({
        model: GAME_MASTER_MODEL,
        max_tokens: GAME_MASTER_MAX_TOKENS,
        system,
        messages,
        output_config: { effort: GAME_MASTER_EFFORT, format: { type: "json_schema", schema: REPLY_SCHEMA } },
        // A refusal re-runs on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      if (message.stop_reason === "refusal") return { kind: "error" };
      const text = replyText(message);
      const reply: Reply = text === null ? { kind: "unreadable" } : readReply(text, area.mode);
      if (reply.kind === "sharpen") return reply;
      let wrong = ["The reply wasn't in the agreed shape."];
      if (reply.kind === "draft") {
        const checked = validateBranch(reply.values, area);
        if (checked.ok) return reply;
        wrong = problems(checked.errors);
      }
      messages.push({ role: "assistant", content: message.content }, { role: "user", content: retryPrompt(wrong) });
    }
    return { kind: "invalid" };
  } catch (error) {
    logFailure(error);
    return { kind: "error" };
  }
}
