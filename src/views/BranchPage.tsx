import type { Branch } from "../db/branches";
import type { NodeState } from "../game/nodes";
import { targetWords } from "./BranchForm";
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
      {/* Both can be backed out of: Edit saves nothing until Save, Delete asks first. */}
      <div class="page-actions">
        <a class="button secondary" href={`/branches/${String(branch.id)}/edit`}>
          Edit branch
        </a>
        <a class="button secondary" href={`/branches/${String(branch.id)}/delete`}>
          Delete branch
        </a>
      </div>
    </Layout>
  );
}
