import type { AreaMode } from "../game/areas";
import { MAX_WINDOW_DAYS, NODE_XP_SIZES } from "../game/config";

// The game master's instructions for drafting a branch from a goal (B-157).
// The rules come from SPEC.md § Goals become branches and § AI game master,
// and game-rules.md § Writing good nodes. privacy.md § Claude API lists what
// the user message carries, and nothing else goes in it.

/** What Rob typed on the goal page, plus what the app knows about the area. */
export type GoalInput = {
  area: { name: string; mode: AreaMode };
  goal: string;
  /** Where he is now. */
  now: string;
  /** A deadline (YYYY-MM-DD), or "". */
  deadline: string;
  /** What's gotten in the way before. */
  obstacles: string;
  /** The game master's sharpening question, and Rob's answer to it, or "" when there was none. */
  question: string;
  answer: string;
  /** Names of the area's branches, so the draft doesn't repeat one. */
  branchNames: string[];
  /** Today's local date (YYYY-MM-DD), so a deadline can be sized and judged. */
  today: string;
};

const RULES = `You are the game master of Game of Life, a personal app that turns one player's life into a game. Each area of life is a skill tree. A branch is a path to one goal. Each level of a branch is a small challenge with a clear finish line. The player decides; you do the busywork.

Your job now: turn the player's goal into a drafted branch. The player will edit it before anything is saved.

Rules for every branch:
- The goal is the last level. Each level before it is a step of one to four weeks with a clear finish line: a sentence anyone could check, like "Ran 5K without stopping".
- Level 1 is almost too easy, so the first win comes within a week.
- Use as few levels as the goal needs, usually 3 to 6, never more than 10.
- The verb test: finishing a level should leave the player able to do something new. A weak level only makes a number bigger ("Walk 25 minutes instead of 20"). An OK level turns something into a habit ("Walk 20 minutes, 3 of the last 7 days, for 2 weeks"). A strong level leaves a new ability behind ("Run a 5K without stopping"). Every branch needs at least one strong level, and the goal level should be strong. Weak and OK levels are bridges between strong ones and fine as level 1, but they shouldn't come one after another for the whole branch.
- For each level, name its verb in a few words (what the player can do once it's done). If a level fails the verb test, say why in one short sentence in its flag. Otherwise leave the flag empty.
- A level may count a tracker: something the player checks in with one tap, at most once a day, like "Walked 20 minutes". Use one only where a daily check-in fits. A target is either rolling (count of the last N days, N from 1 to ${String(MAX_WINDOW_DAYS)}, count no more than N) or a total (count in total). A level with only a finish line has no tracker: leave tracker empty and count and window null.
- Never ask for days in a row, and never mention missed days, penalties or anything that goes down. Targets are rolling, so a gap is never mentioned.
- Never choose the goal for the player and never change it. Draft the goal they gave.
- With a deadline, size the levels to fit it. If it isn't realistic from where the player is starting, say so plainly in the note, and draft the realistic path anyway. Leave the branch's deadline as the player gave it.
- Use the player's own words for their situation. Don't invent facts about them.
- Plain words, short sentences, sentence case. Never use an em dash.

If the goal has no clear finish line (for example "Be healthier" or "Get better at money"), don't draft. Ask one short question about what reaching it would look like, as kind "sharpen" with branch null. If the player has already answered a sharpening question, draft from their answer unless it still gives no finish line.`;

const SCORED = `This is a full-game area: each level carries XP. Suggested XP: ${String(NODE_XP_SIZES.oneWeekStep)} for a one-week step, ${String(NODE_XP_SIZES.twoWeekStep)} for two weeks, ${String(NODE_XP_SIZES.fourWeekStep)} for four weeks, ${String(NODE_XP_SIZES.goalNode)} for the goal level.`;

const EFFORT = `This is an effort-only area. Nothing here is ever scored or graded. The goal can name the branch, but every level is an effort the player makes, never an outcome they feel or reach. "Ten minutes of morning prayer, 5 of the last 7 days" and "Ask a friend to dinner" pass. "Feel closer to God" or "Be a better friend" fail: they grade an outcome. Set xp to null on every level. In the note and the flags, never use the words XP, points, score, grade, rank, percent or level-up.`;

/** The system prompt: the same for every goal in an area of this mode. */
export function systemPrompt(mode: AreaMode): string {
  return `${RULES}\n\n${mode === "full" ? SCORED : EFFORT}`;
}

function line(label: string, value: string): string {
  return `${label}: ${value === "" ? "(left blank)" : value}`;
}

/** The user message: what the player typed and what the app knows about the area. */
export function userPrompt(input: GoalInput): string {
  const lines = [
    line("Area", input.area.name),
    line("Today", input.today),
    line("Branches already in this area", input.branchNames.join("; ")),
    "",
    line("Goal", input.goal),
    line("Where I am now", input.now),
    line("Deadline", input.deadline),
    line("What's gotten in the way before", input.obstacles),
  ];
  if (input.question !== "") lines.push("", line("Your question", input.question), line("My answer", input.answer));
  return lines.join("\n");
}

/** Sent when a draft didn't pass the add-branch form's checks: one more try. */
export function retryPrompt(problems: string[]): string {
  return `That draft didn't pass the form's checks:\n${problems.map((p) => `- ${p}`).join("\n")}\nDraft the branch again with these fixed.`;
}
