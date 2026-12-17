import type { Area } from "../db/areas";
import type { FormErrors } from "../routes/branch-form";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

// Draft a branch from a goal (B-157): the goal, three short questions, and,
// when the game master found the goal too vague, its question and a field to
// answer it. drafting.js turns the button into "Drafting..." while it waits.

export type GoalValues = {
  goal: string;
  now: string;
  deadline: string;
  obstacles: string;
  /** The game master's sharpening question, carried in a hidden field, or "". */
  question: string;
  answer: string;
};

export function emptyGoal(): GoalValues {
  return { goal: "", now: "", deadline: "", obstacles: "", question: "", answer: "" };
}

type FieldProps = { name: keyof GoalValues; label: string; values: GoalValues; errors: FormErrors; type?: "text" | "date" };

function Field({ name, label, values, errors, type = "text" }: FieldProps) {
  const error = errors[name];
  return (
    <div class="field">
      <label for={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        value={values[name]}
        aria-invalid={error === undefined ? undefined : "true"}
        aria-describedby={error === undefined ? undefined : `error-${name}`}
      />
      {error === undefined ? null : (
        <p class="error" id={`error-${name}`}>
          {error}
        </p>
      )}
    </div>
  );
}

type Props = {
  area: Area;
  values: GoalValues;
  errors: FormErrors;
  /** One sentence when the game master didn't answer. */
  failure?: string;
};

export function GoalPage({ area, values, errors, failure }: Props) {
  const handForm = `/areas/${area.slug}/branches/new`;
  const order: (keyof GoalValues)[] = ["goal", "deadline", "answer"];
  const first = order.find((name) => errors[name] !== undefined);
  return (
    <Layout title="Draft a branch" script="/drafting.js">
      <HomeLink />
      <h1>Draft a branch from a goal</h1>
      <p class="subtitle">{area.name}</p>
      {failure === undefined ? null : (
        <p class="notice" role="alert">
          {failure} <a href={handForm}>Add the branch by hand</a>
        </p>
      )}
      {first === undefined ? null : (
        <p class="error-summary" role="alert">
          <a href={`#${first}`}>Check the fields marked below.</a>
        </p>
      )}
      <form method="post" action={`/areas/${area.slug}/goals`} novalidate data-drafting>
        <Field name="goal" label="Goal" values={values} errors={errors} />
        <p class="hint">Name it the way you'd say it, like "Run a 5K". The game master drafts the levels and you edit them.</p>
        <Field name="now" label="Where are you now? (optional)" values={values} errors={errors} />
        <Field name="deadline" label="Deadline (optional)" type="date" values={values} errors={errors} />
        <Field name="obstacles" label="What's gotten in the way before? (optional)" values={values} errors={errors} />
        {values.question === "" ? null : (
          <>
            <input type="hidden" name="question" value={values.question} />
            <p class="notice" role="status" id="question">
              {values.question}
            </p>
            <Field name="answer" label="Your answer" values={values} errors={errors} />
          </>
        )}
        <div class="actions">
          <button class="button" type="submit" data-drafting-button>
            Draft the branch
          </button>
          <a class="button secondary" href={handForm}>
            Add the branch by hand
          </a>
        </div>
      </form>
    </Layout>
  );
}
