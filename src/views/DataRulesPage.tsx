import type { SavedDataRule } from "../db/data-rules";
import type { Tracker } from "../db/trackers";
import type { FormErrors } from "../routes/branch-form";
import { RULE_FIELDS, type RuleValues } from "../routes/data-rule-form";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

/** What a rule looks for, in words: `Calendar: an event with "Gym" in its title, 30 minutes or longer`. */
export function ruleWords(rule: SavedDataRule): string {
  const what = rule.source === "calendar" ? `Calendar: an event with "${rule.match}" in its title` : `Strava: a workout of type "${rule.match}"`;
  return rule.minMinutes === null ? what : `${what}, ${String(rule.minMinutes)} minutes or longer`;
}

function RuleItem({ rule }: { rule: SavedDataRule }) {
  const words = ruleWords(rule);
  return (
    <li class="card card-row">
      <div class="card-text">
        <p class="card-title">{words}</p>
        <p class="card-meta">Checks in: {rule.trackerLabel}</p>
      </div>
      <form method="post" action={`/data-rules/${String(rule.id)}/delete`}>
        <button class="button secondary" type="submit" aria-label={`Delete: ${words}`}>
          Delete
        </button>
      </form>
    </li>
  );
}

function ErrorText({ name, errors }: { name: string; errors: FormErrors }) {
  const error = errors[name];
  return error === undefined ? null : (
    <p class="error" id={`error-${name}`}>
      {error}
    </p>
  );
}

function invalid(name: string, errors: FormErrors, hintId?: string) {
  const error = errors[name];
  const ids = [hintId, error === undefined ? undefined : `error-${name}`].filter((id) => id !== undefined);
  return {
    "aria-invalid": error === undefined ? undefined : "true",
    "aria-describedby": ids.length === 0 ? undefined : ids.join(" "),
  };
}

function AddRule({ trackers, values, errors }: { trackers: Tracker[]; values: RuleValues; errors: FormErrors }) {
  const first = RULE_FIELDS.find((field) => errors[field] !== undefined);
  return (
    <section aria-labelledby="add-rule">
      <h2 id="add-rule">Add a rule</h2>
      {first === undefined ? null : (
        <p class="error-summary" role="alert">
          <a href={`#${first}`}>Check the fields marked below.</a>
        </p>
      )}
      <form method="post" action="/data-rules" novalidate>
        <div class="field">
          <label for="source">Comes from</label>
          <select id="source" name="source" {...invalid("source", errors)}>
            <option value="calendar" selected={values.source === "calendar"}>
              Calendar event
            </option>
            <option value="strava" selected={values.source === "strava"}>
              Strava workout
            </option>
          </select>
          <ErrorText name="source" errors={errors} />
        </div>
        <div class="field">
          <label for="match">Look for</label>
          <input id="match" name="match" type="text" value={values.match} {...invalid("match", errors, "match-hint")} />
          <ErrorText name="match" errors={errors} />
        </div>
        <p class="hint" id="match-hint">
          Calendar: words in the event's title, like "Gym". Strava: the workout type, like "Run" or "Ride". Capitals don't matter.
        </p>
        <div class="field">
          <label for="minutes">At least this many minutes (optional)</label>
          <input id="minutes" name="minutes" type="text" inputmode="numeric" value={values.minutes} {...invalid("minutes", errors)} />
          <ErrorText name="minutes" errors={errors} />
        </div>
        <div class="field">
          <label for="tracker">Checks in</label>
          <select id="tracker" name="tracker" {...invalid("tracker", errors)}>
            <option value="" selected={values.tracker === ""}>
              Pick a tracker
            </option>
            {trackers.map((tracker) => (
              <option value={String(tracker.id)} selected={values.tracker === String(tracker.id)}>
                {tracker.label}
              </option>
            ))}
          </select>
          <ErrorText name="tracker" errors={errors} />
        </div>
        <div class="actions">
          <button class="button" type="submit">
            Add rule
          </button>
        </div>
      </form>
    </section>
  );
}

type Props = { rules: SavedDataRule[]; trackers: Tracker[]; values: RuleValues; errors: FormErrors };

export function DataRulesPage({ rules, trackers, values, errors }: Props) {
  return (
    <Layout title="Data rules">
      <HomeLink tree />
      <h1>Data rules</h1>
      <p class="subtitle">A rule lets a calendar event or a Strava workout check in a tracker for you. It never adds XP.</p>
      <section aria-labelledby="rules">
        <h2 id="rules">Rules</h2>
        {rules.length === 0 ? (
          <p class="muted">No rules yet.</p>
        ) : (
          <ul class="cards">
            {rules.map((rule) => (
              <RuleItem rule={rule} />
            ))}
          </ul>
        )}
      </section>
      {trackers.length === 0 ? (
        <section aria-labelledby="add-rule">
          <h2 id="add-rule">Add a rule</h2>
          <p>
            A rule checks in a tracker, and there are none yet. <a href="/areas">Add a branch</a> with a level that counts a tracker
            first.
          </p>
        </section>
      ) : (
        <AddRule trackers={trackers} values={values} errors={errors} />
      )}
    </Layout>
  );
}
