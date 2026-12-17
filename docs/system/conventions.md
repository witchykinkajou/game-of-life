# Conventions

<!-- Owner: Code Expert persona. The scaffold issue fills in anything marked "set by the scaffold". -->

## TypeScript

- `strict: true`, plus `noUncheckedIndexedAccess`. No `any`, no `as` casts that hide a type, no `@ts-ignore` or `@ts-expect-error`, no `eslint-disable`. Each one is an automatic CHANGES in review.
- Validate input at the boundary (request bodies, form posts, query strings) with a schema, and pass typed values inward.
- Form posts are read with `c.req.parseBody()` with no type argument and no annotation on the result: its generic is an unchecked cast that lint can't see. Each field is narrowed with `typeof value === "string"`. Field names never end in `[]` or contain `.`, which Hono turns into arrays and objects. Numbers must match `^\d+$` and be safe integers.
- JSON bodies are read into a variable annotated `unknown` (`let body: unknown; body = await c.req.json()`), never with a type argument: its generic defaults to `any`, an unchecked cast lint can't see. The read sits in a `try` whose `catch` leads to the route's 400. Each field is narrowed with `typeof`.
- Ids in a path use `:id{[0-9]+}` plus `Number.isSafeInteger`. Ids in a query string use the same whole-number parser (`wholeNumber` in `src/routes/branch-form.ts`). Route tests send `abc`, `1.5` and a 20-digit id with the route's own method.
- Errors at boundaries (D1, request parsing) return typed results or a clear HTTP status. No silent catches.
- In `src/game/`, anything Rob can cause (starting a fourth node, finishing a locked one, a target that can't be met) returns a typed refusal with a reason and a message. Input only a bug can produce (a malformed date, an invalid target, negative XP) throws a `RangeError`. Routes check first, with `checkTarget` and `isLocalDate`, so bad input gives a clear status, never the 500 page.
- Small functions with plain names. Comments only where the why isn't obvious.
- D1 rows are parsed, never typed with `.all<T>()` or `.first<T>()` (a hidden cast).
- A runtime API the installed types don't declare (Vite's `import.meta.glob` in tests) gets a narrow ambient declaration in `test/*.d.ts` whose results are `unknown`, narrowed at runtime. Never declare the hoped-for type. Never add a package only for its types without a Structure review.
- Lint enforces the bans: `consistent-type-assertions: never`, `ban-ts-comment` for all `@ts-` directives, `noInlineConfig` (an `eslint-disable` comment can't take effect). Every file is linted with full types. `pnpm typecheck` covers `tsconfig.json` (src), `test/tsconfig.json`, `tsconfig.node.json` (e2e, configs, scripts) and `tsconfig.client.json` (`public/*.js`: DOM, `checkJs`, the strict flags of `tsconfig.json`, no Node types). A JSDoc cast (`/** @type {T} */ (value)`) is an `as` cast lint can't see, so `public/` scripts have no `@type` comment (enforced by `no-warning-comments`). DOM values are narrowed with `instanceof`.
- A secret is compared only with `sameSecret`, and a session cookie checked only with `verifySession` (`src/auth/session.ts`: Web Crypto, constant time). Never `===`, `startsWith` or a hand-written loop on a secret. Secrets in tests are made up (`vitest.config.ts`, `e2e/secrets.ts`, `.dev.vars.example`).

## Tests

- Tests are written first and fail for the right reason before the code exists (AGENT_LOOP.md steps 4 and 5).
- `test/game/`: one test file per area of `src/game/`. Each invariant in [game-rules.md](game-rules.md) has a test whose name starts with the invariant, e.g. `effort areas are never scored: finishing an effort node adds no XP event`.
- `test/game/no-streaks.test.ts` reads `src/` and `migrations/` as raw text: `streak` and `consecutive`, in any case, may not appear there, comments included.
- `test/routes/`: routes against local D1 with migrations applied, a fresh database per test file. Shared setup (saving a branch, a check-in, a node's moves) lives in `test/helpers/`. Tests that share a file call `clearPlay` first, because the 3-active cap and the XP total are global. Every request is signed in: `signedIn` (`test/helpers/request.ts`) adds a session cookie signed with the made-up `SESSION_SECRET` from `vitest.config.ts`, and `/api/` calls send `authorization: shortcutAuth()`. Only `test/routes/auth.test.ts` calls `app.request` without them, passing its own bindings to test a missing secret. A signed-out request also gets a 303 (to `/sign-in`), so a test that expects a redirect checks its `location` too.
- `test/views/`: pure view helpers, such as the progress words.
- `test/gm/`: the game master (B-157): the prompt, reading a reply, and the client with an injected transport. No test calls Claude: the client gets `fakeTransport` (`src/gm/fake.ts`) or a hand-written one, and routes get the fake through `GAME_MASTER=fake` (`vitest.config.ts`, `e2e/secrets.ts`). The fake picks its reply from words in the goal ("healthier", "no answer", "unfit", "second try"), and its drafts are invented and plain.
- `test/db/`: queries against local D1. Storage is fresh per test file, not per test: a test that changes the schema or breaks the data goes in its own file.
- `e2e/`: Playwright at 390px and 1280px (projects `390` and `1280`, sizes in `e2e/env.ts`) for every screen and flow an issue names. `pnpm e2e` runs each width as its own run (`--project=390`, then `--project=1280`), each with its own `wrangler dev` on port `E2E_PORT` (default 8799, checked in `e2e/env.ts`) and D1 state in `.wrangler/e2e`, wiped and migrated. When two worktrees run the gate at once, each sets its own port: `E2E_PORT=8798 scripts/check.sh`. The phone viewport is 390 x 797 (ui.md principle 1). Each run starts with a setup project (`390-sign-in`, `1280-sign-in`) running `e2e/sign-in.setup.ts`. It signs in through the form and saves the cookie to `.wrangler/e2e-signed-in.json`, and every later project starts from it. Then specs named `*.first.spec.ts` run (projects `390-first-run` and `1280-first-run`), on a database with no branches. A spec that tests signing in opts out with `test.use({ storageState: { cookies: [], origins: [] } })`. The e2e `wrangler dev` gets made-up secrets from `e2e/secrets.ts` through `--var`, which wins over any `.dev.vars`. Shortcut calls send `SHORTCUT_HEADERS`. A bare `playwright test` runs both widths on one database and fails. Specs in a run share one database in file order, so each spec's nodes use titles no other spec uses. Tracker labels too, because check-ins stay in the database for later specs. A spec that starts nodes shelves them in `test.afterAll`, which runs even when a test fails, so a failure can't carry the 3-active cap into the next spec. `onFirstScreen` (`e2e/page.ts`) waits for the page's load event before it measures, so the stylesheet has applied. Report screenshots: `REPORT_SHOTS=docs/night-shift/reports/YYYY-MM-DD pnpm e2e` saves `<ISSUE>-<state>-<390|1280>-<light|dark>.png` (the page's width, in any project) through `e2e/shots.ts`. The gate never sets `REPORT_SHOTS`, so it never writes into `docs/`.
- `e2e/*.first.spec.ts`: a spec that needs the empty database. It runs in the width's `*-first-run` project, after sign-in and before the rest of that width, which depends on it, so if it fails the rest don't run. The project sets the width; the spec runs serially and leaves the database as it found it.
- Rows no route can make yet (a level's state) come from `e2e/fixtures/<name>.sql`, loaded with `wrangler d1 execute DB --local --persist-to .wrangler/e2e --file ...` (never `--remote`). Every row has `created_at` `2000-01-01T00:00:00.000Z`, and `<name>-cleanup.sql` deletes exactly those rows in `afterAll`. Once a route can make a row, the spec uses the route. Vitest fixtures save through `src/db/` and set states with SQL (`test/tree-fixtures.ts`).
- Never skip a test, never loosen a check. A flaky test goes in TODO.md with its name and error.

## Commands

```
pnpm install            # also generates worker-configuration.d.ts and installs Playwright's Chromium
pnpm dev                # wrangler dev, local D1, http://localhost:8787 (once first: cp .dev.vars.example .dev.vars)
pnpm check              # typecheck, lint, test, e2e (scripts/check.sh adds the writing lint)
pnpm typecheck          # wrangler types, then tsc on all four tsconfigs
pnpm lint               # eslint, no warnings allowed
pnpm test               # vitest in the Workers runtime
pnpm e2e                # Playwright, once per width, its own wrangler dev on port E2E_PORT (default 8799)
pnpm db:migrate:local   # apply migrations/ to the local dev database
pnpm cf:typegen         # wrangler types, after any wrangler.jsonc change
pnpm cf:deploy          # Rob only, never the night shift
```

## Commits

Conventional commits with the Linear id: `feat(B-123): add one-tap check-ins`. Types: `feat`, `fix`, `test`, `docs`, `chore`. The body, for Rob a week from now: what changed, why, structure changes (or "none"), what was tested and what wasn't. No real personal data in a message: the repo is public.

## Cloudflare

Follow Cloudflare's Workers guidance (the `cloudflare:workers-best-practices` and `cloudflare:wrangler` skills, when the session has them). Pin `compatibility_date` in `wrangler.jsonc`. Set `WRANGLER_SEND_METRICS=false` for scripted runs so Wrangler never stops on a prompt.
