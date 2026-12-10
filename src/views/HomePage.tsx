import type { Area } from "../db/areas";
import type { AreaMode } from "../game/areas";
import { Layout } from "./Layout";

const groups: { mode: AreaMode; heading: string; id: string }[] = [
  { mode: "full", heading: "Full game", id: "group-full" },
  { mode: "effort", heading: "Effort only", id: "group-effort" },
  { mode: "undecided", heading: "Not decided yet", id: "group-undecided" },
];

export function HomePage({ areas }: { areas: Area[] }) {
  return (
    <Layout>
      <nav class="top">
        <a class="top-link" href="/tree">
          Tree
        </a>
      </nav>
      <h1>Game of Life</h1>
      {groups.map((group) => (
        <section aria-labelledby={group.id}>
          <h2 id={group.id}>{group.heading}</h2>
          <ul class="areas">
            {areas
              .filter((area) => area.mode === group.mode)
              .map((area) => (
                <li>
                  <a href={`/areas/${area.slug}/branches/new`}>{area.name}</a>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Layout>
  );
}
