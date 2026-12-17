import type { AreaSummary } from "../db/tree";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";
import { MODE_GROUPS } from "./modes";

function branchCount(n: number): string {
  return n === 1 ? "1 branch" : `${String(n)} branches`;
}

// One area: its name opens its page. A plain count, never a grade, so it shows
// in effort areas too (game-rules.md, Reading).
function AreaItem({ summary }: { summary: AreaSummary }) {
  const { area, branchCount: count, active } = summary;
  return (
    <li>
      <a class="tree-area" href={`/areas/${area.slug}`}>
        {area.name}
      </a>
      {count === 0 ? (
        <p class="muted">
          No branches yet. <a class="add-one" href={`/areas/${area.slug}/branches/new`}>Add one</a>.
        </p>
      ) : (
        <p class="muted">{branchCount(count)}</p>
      )}
      {active.map((title) => (
        <p>Active: {title}</p>
      ))}
    </li>
  );
}

export function TreePage({ summaries }: { summaries: AreaSummary[] }) {
  return (
    <Layout title="Tree">
      <HomeLink />
      <h1>Tree</h1>
      {MODE_GROUPS.map((group) => (
        <section aria-labelledby={group.id}>
          <h2 id={group.id}>{group.heading}</h2>
          <ul class="tree">
            {summaries
              .filter((summary) => summary.area.mode === group.mode)
              .map((summary) => (
                <AreaItem summary={summary} />
              ))}
          </ul>
        </section>
      ))}
      {/* B-164: which calendar events and workouts check in a tracker. */}
      <p class="tree-footer">
        <a class="button secondary" href="/data-rules">
          Data rules
        </a>
      </p>
    </Layout>
  );
}
