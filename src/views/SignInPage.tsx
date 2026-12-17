import { Layout } from "./Layout";

// B-153. The only pages a signed-out visitor sees, so neither links home: home
// would send them straight back here (ui.md § Forms reading).

/**
 * One field, so its one error sits under it with no summary above. `error`: the
 * passphrase didn't match: one sentence, no hint, and the field comes back empty.
 */
export function SignInPage({ error }: { error: string | null }) {
  return (
    <Layout title="Sign in">
      <h1>Sign in</h1>
      <form method="post" action="/sign-in" novalidate>
        <div class="field">
          <label for="passphrase">Passphrase</label>
          <input
            id="passphrase"
            name="passphrase"
            type="password"
            autocomplete="current-password"
            aria-invalid={error === null ? undefined : "true"}
            aria-describedby={error === null ? undefined : "error-passphrase"}
          />
          {error === null ? null : (
            <p class="error" id="error-passphrase">
              {error}
            </p>
          )}
        </div>
        <button class="button" type="submit">
          Sign in
        </button>
      </form>
    </Layout>
  );
}

/** A secret is missing: nothing works until the player sets it. No field, which would only refuse again (ui.md § States). */
export function NotSetUpPage({ message }: { message: string }) {
  return (
    <Layout title="Not set up">
      <h1>Not set up</h1>
      <p>{message}</p>
      <a class="button" href="/">
        Try again
      </a>
    </Layout>
  );
}
