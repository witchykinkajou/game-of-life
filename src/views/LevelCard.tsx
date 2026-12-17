import type { Level } from "../db/branches";
import type { NodeState } from "../game/nodes";

// One level on an area page. The state is a word in a pill whose shape differs
// per state (app.css), so colour is never the only cue.

const STATE_WORDS: Record<NodeState, string> = {
  locked: "Locked",
  available: "Available",
  active: "Active",
  shelved: "Shelved",
  done: "Done",
};

// A target in plain words, always labelled, so it can't be read as effort
// already counted (game-rules.md, Reading): "Target: Sat quietly, 5 of the last 7 days".
function targetWords(target: NonNullable<Level["target"]>): string {
  const amount =
    target.kind === "rolling" ? `${String(target.count)} of the last ${String(target.windowDays)} days` : `${String(target.count)} in total`;
  return `Target: ${target.tracker.label}, ${amount}`;
}

/** `scored` comes from isScored: only a full-game area ever shows XP (invariant 1). */
export function LevelCard({ level, scored }: { level: Level; scored: boolean }) {
  return (
    <li class={`level-card state-${level.state}`}>
      <div class="level-head">
        <h3>{level.title}</h3>
        <span class="state">{STATE_WORDS[level.state]}</span>
      </div>
      <p>{level.finishLine}</p>
      {level.target === null ? null : <p class="muted">{targetWords(level.target)}</p>}
      {scored && level.xp !== null ? <p class="muted">+{level.xp} XP</p> : null}
      {level.reward === null ? null : <p class="muted">Reward: {level.reward}</p>}
    </li>
  );
}
