import type { Area } from "../db/areas";
import type { AreaMode } from "../game/areas";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

// All areas: the area list that was the home screen until B-150. Each area
// links to its add-branch form. B-152's tree view takes its place.

const groups: { mode: AreaMode; heading: string; id: string }[] = [
  { mode: "full", heading: "Full game", id: "group-full" },
  { mode: "effort", heading: "Effort only", id: "group-effort" },
  { mode: "undecided", heading: "Not decided yet", id: "group-undecided" },
];

export function AreasPage({ areas }: { areas: Area[] }) {
  return (
    <Layout title="All areas">
      <HomeLink />
      <h1>All areas</h1>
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
