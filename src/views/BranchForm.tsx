import type { Area } from "../db/areas";
import type { Tracker } from "../db/trackers";
import { NODE_XP_SIZES } from "../game/config";
import type { VerbLine } from "../gm/reply";
import { MAX_ROWS, type BranchValues, type FormErrors, type LevelValues } from "../routes/branch-form";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

type FieldProps = {
  name: string;
  label: string;
  value: string;
  errors: FormErrors;
  hintId?: string;
  type?: "text" | "date";
  numeric?: boolean;
  /** False when the error is shown elsewhere: the target row shows its errors under the row. */
  showError?: boolean;
};

function describedBy(hintId: string | undefined, error: string | undefined, name: string): string | undefined {
  const ids = [hintId, error === undefined ? undefined : `error-${name}`].filter((id) => id !== undefined);
  return ids.length === 0 ? undefined : ids.join(" ");
}

function ErrorText({ name, errors }: { name: string; errors: FormErrors }) {
  const error = errors[name];
  return error === undefined ? null : (
    <p class="error" id={`error-${name}`}>
      {error}
    </p>
  );
}

function Field({ name, label, value, errors, hintId, type = "text", numeric = false, showError = true }: FieldProps) {
  const error = errors[name];
  return (
    <div class={numeric ? "field field-small" : "field"}>
      <label for={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        inputmode={numeric ? "numeric" : undefined}
        list={name.startsWith("tracker-") ? "trackers" : undefined}
        aria-invalid={error === undefined ? undefined : "true"}
        aria-describedby={describedBy(hintId, error, name)}
      />
      {showError ? <ErrorText name={name} errors={errors} /> : null}
    </div>
  );
}

function LevelRow({ level, index, errors, scored }: { level: LevelValues; index: number; errors: FormErrors; scored: boolean }) {
  const n = String(index);
  const kindName = `kind-${n}`;
  const kindError = errors[kindName];
  return (
    <fieldset class="level" id={`level-${String(index + 1)}`}>
      <legend>Level {index + 1}</legend>
      <Field name={`title-${n}`} label="Title" value={level.title} errors={errors} />
      <Field name={`finish-${n}`} label="Finish line" value={level.finish} errors={errors} />
      <Field name={`tracker-${n}`} label="Tracker (optional)" value={level.tracker} errors={errors} hintId="tracker-hint" />
      <div class="target">
        <Field name={`count-${n}`} label="How many" value={level.count} errors={errors} numeric showError={false} />
        <div class="field field-small">
          <label for={kindName}>Counted</label>
          <select
            id={kindName}
            name={kindName}
            aria-invalid={kindError === undefined ? undefined : "true"}
            aria-describedby={describedBy(undefined, kindError, kindName)}
          >
            <option value="rolling" selected={level.kind === "rolling"}>
              of the last
            </option>
            <option value="total" selected={level.kind === "total"}>
              in total
            </option>
          </select>
        </div>
        <Field name={`window-${n}`} label="Days" value={level.window} errors={errors} numeric showError={false} />
      </div>
      <div class="target-errors">
        <ErrorText name={`count-${n}`} errors={errors} />
        <ErrorText name={kindName} errors={errors} />
        <ErrorText name={`window-${n}`} errors={errors} />
      </div>
      <Field name={`reward-${n}`} label="Reward (optional)" value={level.reward} errors={errors} />
      {scored ? <Field name={`xp-${n}`} label="XP" value={level.xp} errors={errors} hintId="xp-hint" numeric /> : null}
    </fieldset>
  );
}

// Field names in page order, so the summary can link to the first mistake.
function firstError(values: BranchValues, errors: FormErrors): string | undefined {
  const order = ["name", "goal", "reward", "deadline", "levels"];
  values.levels.forEach((_, i) => {
    for (const field of ["title", "finish", "tracker", "count", "kind", "window", "reward", "xp"]) order.push(`${field}-${String(i)}`);
  });
  const name = order.find((field) => errors[field] !== undefined);
  return name === "levels" ? "error-levels" : name;
}

type Props = {
  area: Area;
  values: BranchValues;
  errors: FormErrors;
  trackers: Tracker[];
  /** The game master's draft (B-157): its note and each level's verb, shown above the filled form. */
  draft?: { note: string; verbs: VerbLine[] };
  /** One sentence above the form, such as a draft that didn't fit it. */
  notice?: string;
};

// The game master's notes on its draft. Each level's verb shows the verb test
// was applied, and a level that fails it is flagged (game-rules.md § Writing good nodes).
function DraftNotes({ note, verbs }: { note: string; verbs: VerbLine[] }) {
  return (
    <section class="draft" aria-labelledby="draft-heading">
      <h2 id="draft-heading">The game master's draft</h2>
      <p>Change anything below, then save. Nothing is saved until you do.</p>
      {note === "" ? null : <p class="notice">{note}</p>}
      <ul class="draft-verbs">
        {verbs.map((line, i) => (
          <li>
            Level {i + 1}: {line.verb}
            {line.flag === "" ? null : <span class="flag"> Check this one: {line.flag}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BranchForm({ area, values, errors, trackers, draft, notice }: Props) {
  const action = `/areas/${area.slug}/branches`;
  const scored = area.mode === "full";
  const rows = values.levels.length;
  const first = firstError(values, errors);
  const sizes = NODE_XP_SIZES;
  return (
    <Layout title="Add a branch">
      <HomeLink />
      <h1>Add a branch</h1>
      <p class="subtitle">{area.name}</p>
      {notice === undefined ? null : (
        <p class="notice" role="status">
          {notice}
        </p>
      )}
      {draft === undefined ? null : <DraftNotes note={draft.note} verbs={draft.verbs} />}
      {first === undefined ? null : (
        <p class="error-summary" role="alert">
          <a href={`#${first}`}>Check the fields marked below.</a>
        </p>
      )}
      <form method="post" action={action} novalidate>
        <input type="hidden" name="rows" value={String(rows)} />
        <Field name="name" label="Branch name" value={values.name} errors={errors} />
        <Field name="goal" label="Goal (optional)" value={values.goal} errors={errors} />
        <Field name="reward" label="Reward (optional)" value={values.reward} errors={errors} hintId="reward-hint" />
        <p class="hint" id="reward-hint">
          Something real for finishing the branch.
        </p>
        <Field name="deadline" label="Deadline (optional)" type="date" value={values.deadline} errors={errors} />

        <h2>Levels</h2>
        <p class="hint" id="tracker-hint">
          A level can count a tracker, like "Walked 20 minutes, 3 of the last 7 days". Leave the tracker blank for a level with
          only a finish line.
        </p>
        {scored ? (
          <p class="hint" id="xp-hint">
            XP for each level. Suggested: {sizes.oneWeekStep} for a one-week step, {sizes.twoWeekStep} for two weeks,{" "}
            {sizes.fourWeekStep} for four weeks, {sizes.goalNode} for the goal.
          </p>
        ) : null}
        <ErrorText name="levels" errors={errors} />
        {values.levels.map((level, index) => (
          <LevelRow level={level} index={index} errors={errors} scored={scored} />
        ))}
        <datalist id="trackers">
          {trackers.map((tracker) => (
            <option value={tracker.label}></option>
          ))}
        </datalist>

        <div class="actions">
          <button class="button" type="submit" name="intent" value="save">
            Save branch
          </button>
          {rows < MAX_ROWS ? (
            <button
              class="button secondary"
              type="submit"
              name="intent"
              value="add-level"
              formaction={`${action}#level-${String(rows + 1)}`}
            >
              Add a level
            </button>
          ) : null}
        </div>
      </form>
    </Layout>
  );
}
