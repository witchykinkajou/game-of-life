import type { Area } from "../db/areas";
import type { AreaBranch } from "../db/tree";
import { isScored } from "../game/areas";
import { formatDay } from "./format";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";
import { LevelCard } from "./LevelCard";
import { MODE_WORDS } from "./modes";

function BranchSection({ branch, scored }: { branch: AreaBranch; scored: boolean }) {
  const headingId = `branch-${String(branch.id)}`;
  return (
    <section class="branch" aria-labelledby={headingId}>
      {/* The branch name opens its branch page: Shortcut codes, and Edit or Delete once they exist. */}
      <h2 id={headingId}>
        <a class="branch-link" href={`/branches/${String(branch.id)}`}>
          {branch.name}
        </a>
      </h2>
      {branch.goal === null ? null : <p>Goal: {branch.goal}</p>}
      {branch.reward === null ? null : <p>Reward: {branch.reward}</p>}
      {branch.deadline === null ? null : <p>Deadline: {formatDay(branch.deadline)}</p>}
      <ol class="levels">
        {branch.levels.map((level) => (
          <LevelCard level={level} scored={scored} />
        ))}
      </ol>
    </section>
  );
}

export function AreaPage({ area, branches }: { area: Area; branches: AreaBranch[] }) {
  // Only a full-game area shows XP (invariant 1).
  const scored = isScored(area.mode);
  return (
    <Layout title={area.name}>
      <HomeLink tree />
      <h1>{area.name}</h1>
      <p class="subtitle">{MODE_WORDS[area.mode]}</p>
      {branches.length === 0 ? <p>No branches yet.</p> : branches.map((branch) => <BranchSection branch={branch} scored={scored} />)}
      <div class="actions">
        <a class="button" href={`/areas/${area.slug}/branches/new`}>
          Add a branch
        </a>
        <a class="button secondary" href={`/areas/${area.slug}/goals/new`}>
          Draft a branch from a goal
        </a>
      </div>
    </Layout>
  );
}
