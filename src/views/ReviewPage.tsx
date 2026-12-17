import type { Child } from "hono/jsx";
import type { WeekReview } from "../game/review";
import { formatMonthDay } from "./format";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";
import { quietWords, startedWords, weekWords } from "./progress";

// The Sunday review, part 1: the week on one page, no AI yet. Every empty state
// is one calm sentence (ui.md principle 4). XP shows only in a full-game area,
// and only a full-game level is ever called stalled (invariant 1).

function Section({ id, heading, empty, children }: { id: string; heading: string; empty: string | null; children: Child }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      {empty === null ? children : <p class="muted">{empty}</p>}
    </section>
  );
}

function Item({ title, meta }: { title: string; meta: (string | null)[] }) {
  return (
    <li class="card">
      <p class="card-title">{title}</p>
      <p class="card-meta">{meta.filter((part) => part !== null).join(" · ")}</p>
    </li>
  );
}

export function ReviewPage({ review }: { review: WeekReview }) {
  const { from, to, checkins, finished, active, quiet, startable } = review;
  return (
    <Layout title="Sunday review">
      <HomeLink />
      <h1>Sunday review</h1>
      <p class="subtitle">{`${formatMonthDay(from)} to ${formatMonthDay(to)}`}</p>
      <Section id="checkins-heading" heading="Check-ins" empty={checkins.length === 0 ? "No check-ins this week yet." : null}>
        <ul class="review-list">
          {checkins.map((week) => (
            <li>{weekWords(week.label, week.days)}</li>
          ))}
        </ul>
      </Section>
      <Section id="finished-heading" heading="Finished this week" empty={finished.length === 0 ? "Nothing finished this week." : null}>
        <ul class="cards">
          {finished.map((level) => (
            <Item title={level.title} meta={[level.areaName, level.xp === null ? null : `+${String(level.xp)} XP`]} />
          ))}
        </ul>
      </Section>
      <Section id="active-heading" heading="Active" empty={active.length === 0 ? "Nothing active right now." : null}>
        <ul class="cards">
          {active.map((level) => (
            <Item title={level.title} meta={[level.areaName, startedWords(level.firstDay, to)]} />
          ))}
        </ul>
      </Section>
      <Section id="quiet-heading" heading="Worth a look" empty={quiet.length === 0 ? "Nothing has gone quiet." : null}>
        <ul class="cards">
          {quiet.map((level) => (
            <Item title={level.title} meta={[level.areaName, quietWords(level)]} />
          ))}
        </ul>
      </Section>
      <Section id="startable-heading" heading="Ready to start" empty={startable.length === 0 ? "Nothing to start right now." : null}>
        <ul class="cards">
          {startable.map((level) => (
            <Item title={level.title} meta={[level.branchName, level.areaName, level.shelved ? "Shelved" : null]} />
          ))}
        </ul>
      </Section>
    </Layout>
  );
}
