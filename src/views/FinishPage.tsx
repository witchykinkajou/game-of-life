import type { PlayNode } from "../db/nodes";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

// The one step between Finish on the home screen and a done level. A finish
// can't be undone: the level stays done and its XP never goes away
// (invariant 2), so a mis-tap stops here (game-rules.md § Node states).

type Props = {
  node: PlayNode;
  /** The XP finishing gives, or null in an effort or undecided area (invariant 1). */
  xp: number | null;
  /** True when finishing opens the next level. */
  unlocks: boolean;
};

export function FinishPage({ node, xp, unlocks }: Props) {
  const gives = xp === null ? "" : `Finishing gives +${String(xp)} XP. `;
  const opens = unlocks ? " The next level opens." : "";
  return (
    <Layout title="Finish this level?">
      <HomeLink />
      <h1>Finish this level?</h1>
      <div class="card">
        <p class="card-meta">
          {node.area.name} · {node.branch.name}
        </p>
        <h2 class="card-heading">{node.title}</h2>
        <p>{node.finishLine}</p>
      </div>
      <p>{`${gives}It can't be undone: the level stays done.${opens}`}</p>
      {/* The move that can't be undone is the filled button; backing out is outlined (ui.md principle 5). */}
      <div class="page-actions">
        <form method="post" action={`/nodes/${String(node.id)}/finish`}>
          <button class="button" type="submit" aria-label={`Finish: ${node.title}`}>
            Finish
          </button>
        </form>
        <a class="button secondary" href="/">
          Not yet
        </a>
      </div>
    </Layout>
  );
}
