import type { ActiveCard, CheckInButton, HomeData, StartCard } from "../routes/home-data";
import { Layout } from "./Layout";

// The home screen: level and XP, today's check-ins, the active nodes, then what
// can be started. ui.md principle 1: check-ins first, and with the active nodes
// on the first screen at 390 x 797.

/** A button that says its word, and names its node to screen readers: "Finish: Walk 20 minutes". */
function MoveButton({ id, action, label, title, secondary = false }: { id: number; action: "start" | "finish" | "shelve"; label: string; title: string; secondary?: boolean }) {
  return (
    <form method="post" action={`/nodes/${String(id)}/${action}`}>
      <button class={secondary ? "button secondary" : "button"} type="submit" aria-label={`${label}: ${title}`}>
        {label}
      </button>
    </form>
  );
}

function ActiveNode({ node }: { node: ActiveCard }) {
  return (
    <li class="card">
      <p class="card-meta">{node.xp === null ? node.areaName : `${node.areaName} · +${String(node.xp)} XP`}</p>
      <h3>{node.title}</h3>
      <p>{node.finishLine}</p>
      <p class="progress">
        {node.progress}
        {node.met ? " · Target reached" : null}
      </p>
      {/* Finish can't be undone, so it's the filled button; Shelve can, so it's outlined (ui.md principle 5). */}
      <div class="card-actions">
        <MoveButton id={node.id} action="finish" label="Finish" title={node.title} />
        <MoveButton id={node.id} action="shelve" label="Shelve" title={node.title} secondary />
      </div>
    </li>
  );
}

/**
 * One tracker: one tap checks it in, with no confirm (invariant 7). Once it's
 * in, the button says so and Undo sits beside it (invariant 6). Plain forms;
 * public/checkins.js posts them without a reload. `data-checkin` names the
 * tracker so the script can put focus back on it.
 */
function CheckInRow({ item }: { item: CheckInButton }) {
  const path = `/checkins/${String(item.trackerId)}`;
  const tracker = String(item.trackerId);
  return (
    <li class="checkin">
      <form method="post" action={path} data-checkin={tracker}>
        <button class={item.inToday ? "checkin-button is-in" : "checkin-button"} type="submit">
          {item.inToday ? `${item.label} · In` : item.label}
        </button>
      </form>
      {item.inToday ? (
        <form method="post" action={`${path}/undo`} data-checkin={tracker}>
          <button class="button secondary undo" type="submit" aria-label={`Undo: ${item.label}`}>
            Undo
          </button>
        </form>
      ) : null}
    </li>
  );
}

function StartNode({ node }: { node: StartCard }) {
  const meta = [node.branchName, node.xp === null ? null : `+${String(node.xp)} XP`, node.shelved ? "Shelved" : null].filter((part) => part !== null);
  return (
    <li class="card card-row">
      <div class="card-text">
        <p class="card-title">{node.title}</p>
        <p class="card-meta">{meta.join(" · ")}</p>
      </div>
      <MoveButton id={node.id} action="start" label="Start" title={node.title} />
    </li>
  );
}

/** `refusal`: a move src/game/ refused, shown in place of the finished line. */
export function HomePage({ data, refusal }: { data: HomeData; refusal: string | null }) {
  const { level, finished, checkIns, active, available } = data;
  const notice = refusal ?? finished?.line ?? null;
  const next = refusal === null ? (finished?.next ?? null) : null;
  return (
    <Layout script="/checkins.js">
      <header class="player">
        <h1>{`Level ${String(level.level)}`}</h1>
        {/* The Sunday review (B-158), every day, and B-152's tree view. "Add a branch" still opens the area list at /areas. */}
        <nav class="header-links">
          <a class="header-link" href="/review">
            Sunday review
          </a>
          <a class="header-link" href="/tree">
            Tree
          </a>
        </nav>
        <p class="xp">{`${String(level.xp)} of ${String(level.nextLevelAt)} XP to level ${String(level.level + 1)}`}</p>
      </header>
      {notice === null ? null : (
        <p class="notice" role="status">
          {notice}
        </p>
      )}
      {/* ui.md principle 2: after a finish, the next node to choose from. */}
      {next === null ? null : (
        <ul class="cards">
          <StartNode node={next} />
        </ul>
      )}
      {checkIns.length === 0 ? null : (
        <section aria-labelledby="today-heading">
          <h2 id="today-heading">Today</h2>
          <ul class="checkins">
            {checkIns.map((item) => (
              <CheckInRow item={item} />
            ))}
          </ul>
        </section>
      )}
      {active.length === 0 ? null : (
        <section aria-labelledby="active-heading">
          <h2 id="active-heading">Active</h2>
          <ul class="cards">
            {active.map((node) => (
              <ActiveNode node={node} />
            ))}
          </ul>
        </section>
      )}
      {available.length === 0 ? null : (
        <section aria-labelledby="available-heading">
          <h2 id="available-heading">Available</h2>
          {available.map((group) => (
            <>
              <h3 class="group-heading">{group.areaName}</h3>
              <ul class="cards">
                {group.nodes.map((node) => (
                  <StartNode node={node} />
                ))}
              </ul>
            </>
          ))}
        </section>
      )}
      {active.length === 0 && available.length === 0 ? (
        <div class="empty">
          <p>{data.hasBranches ? "Nothing to start right now." : "No branches yet."}</p>
          <a class="button" href="/areas">
            Add a branch
          </a>
        </div>
      ) : null}
      {/* ui.md principle 5 reading (B-153): at the very bottom, so the first screen doesn't change. */}
      <form class="sign-out" method="post" action="/sign-out">
        <button class="button secondary" type="submit">
          Sign out
        </button>
      </form>
    </Layout>
  );
}
