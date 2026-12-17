import type { Area } from "../db/areas";
import type { AreaMode } from "../game/areas";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

// All areas: the area list that was the home screen until B-150. Each area
// links to its add-branch form, and lists its branches, each linking to its
// page (where it can be edited or deleted). B-152's tree view takes its place.

const groups: { mode: AreaMode; heading: string; id: string }[] = [
  { mode: "full", heading: "Full game", id: "group-full" },
  { mode: "effort", heading: "Effort only", id: "group-effort" },
  { mode: "undecided", heading: "Not decided yet", id: "group-undecided" },
];

export function AreasPage({ areas, branches }: { areas: Area[]; branches: { id: number; name: string; areaId: number }[] }) {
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
                  {branches.some((branch) => branch.areaId === area.id) ? (
                    <ul class="area-branches" aria-label={`${area.name} branches`}>
                      {branches
                        .filter((branch) => branch.areaId === area.id)
                        .map((branch) => (
                          <li>
                            <a href={`/branches/${String(branch.id)}`}>{branch.name}</a>
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Layout>
  );
}
