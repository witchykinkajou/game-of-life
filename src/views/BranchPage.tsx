import type { Branch, Level } from "../db/branches";
import type { NodeState } from "../game/nodes";
import { formatDay } from "./format";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

const STATE_WORDS: Record<NodeState, string> = {
  locked: "Locked",
  available: "Available",
  active: "Active",
  shelved: "Shelved",
  done: "Done",
};

// A target in plain words: "Walked 20 minutes: 3 of the last 7 days".
function targetWords(target: NonNullable<Level["target"]>): string {
  const amount =
    target.kind === "rolling" ? `${String(target.count)} of the last ${String(target.windowDays)} days` : `${String(target.count)} in total`;
  return `${target.tracker.label}: ${amount}`;
}

export function BranchPage({ branch }: { branch: Branch }) {
  // Only full-game areas show XP (invariant 1).
  const scored = branch.area.mode === "full";
  return (
    <Layout title={branch.name}>
      <HomeLink />
      <h1>{branch.name}</h1>
      <p class="subtitle">{branch.area.name}</p>
      {branch.goal === null ? null : <p>Goal: {branch.goal}</p>}
      {branch.reward === null ? null : <p>Reward: {branch.reward}</p>}
      {branch.deadline === null ? null : <p>Deadline: {formatDay(branch.deadline)}</p>}
      <ol class="levels">
        {branch.levels.map((level) => (
          <li class={`level-card state-${level.state}`}>
            <div class="level-head">
              <h2>{level.title}</h2>
              <span class="state">{STATE_WORDS[level.state]}</span>
            </div>
            <p>{level.finishLine}</p>
            {level.target === null ? null : <p class="muted">{targetWords(level.target)}</p>}
            {/* What a Shortcut sends as `tracker` (runbook.md § iOS Shortcuts). */}
            {level.target === null ? null : <p class="muted">Shortcut code: {level.target.tracker.slug}</p>}
            {scored && level.xp !== null ? <p class="muted">+{level.xp} XP</p> : null}
            {level.reward === null ? null : <p class="muted">Reward: {level.reward}</p>}
          </li>
        ))}
      </ol>
    </Layout>
  );
}
