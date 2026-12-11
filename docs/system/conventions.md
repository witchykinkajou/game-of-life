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

## Tests

- Tests are written first and fail for the right reason before the code exists (AGENT_LOOP.md steps 4 and 5).
- `test/game/`: one test file per area of `src/game/`. Each invariant in [game-rules.md](game-rules.md) has a test whose name starts with the invariant, e.g. `effort areas are never scored: finishing an effort node adds no XP event`.
- `test/game/no-streaks.test.ts` reads `src/` and `migrations/` as raw text: `streak` and `consecutive`, in any case, may not appear there, comments included.
- `test/routes/`: routes against local D1 with migrations applied, a fresh database per test file. Shared setup (saving a branch, a check-in, a node's moves) lives in `test/helpers/`. Tests that share a file call `clearPlay` first, because the 3-active cap and the XP total are global.
- `test/views/`: pure view helpers, such as the progress words.
- `test/db/`: queries against local D1. Storage is fresh per test file, not per test: a test that changes the schema or breaks the data goes in its own file.
- `e2e/`: Playwright at 390px and 1280px (projects `390` and `1280`) for every screen and flow an issue names. `pnpm e2e` runs each width as its own run (`--project=390`, then `--project=1280`), each with its own `wrangler dev` on port 8799 and D1 state in `.wrangler/e2e`, wiped and migrated. The phone viewport is 390 x 797 (ui.md principle 1). Specs named `*.first.spec.ts` run first in each run (projects `390-first-run` and `1280-first-run`), on a database with no branches. A bare `playwright test` runs both widths on one database and fails. Specs in a run share one database in file order, so each spec's nodes use titles no other spec uses. Tracker labels too, because check-ins stay in the database for later specs. A spec that starts nodes shelves them in `test.afterAll`, which runs even when a test fails, so a failure can't carry the 3-active cap into the next spec. `onFirstScreen` (`e2e/page.ts`) waits for the page's load event before it measures, so the stylesheet has applied. Report screenshots: `REPORT_SHOTS=docs/night-shift/reports/YYYY-MM-DD pnpm e2e` saves `<ISSUE>-<state>-<390|1280>-<light|dark>.png` through `e2e/shots.ts`. The gate never sets `REPORT_SHOTS`, so it never writes into `docs/`.
- Never skip a test, never loosen a check. A flaky test goes in TODO.md with its name and error.

## Commands

```
pnpm install            # also generates worker-configuration.d.ts and installs Playwright's Chromium
pnpm dev                # wrangler dev, local D1, http://localhost:8787
pnpm check              # typecheck, lint, test, e2e (scripts/check.sh adds the writing lint)
pnpm typecheck          # wrangler types, then tsc on all four tsconfigs
pnpm lint               # eslint, no warnings allowed
pnpm test               # vitest in the Workers runtime
pnpm e2e                # Playwright, once per width, its own wrangler dev on port 8799
pnpm db:migrate:local   # apply migrations/ to the local dev database
pnpm cf:typegen         # wrangler types, after any wrangler.jsonc change
pnpm cf:deploy          # Rob only, never the night shift
```

## Commits

Conventional commits with the Linear id: `feat(B-123): add one-tap check-ins`. Types: `feat`, `fix`, `test`, `docs`, `chore`. The body, for Rob a week from now: what changed, why, structure changes (or "none"), what was tested and what wasn't. No real personal data in a message: the repo is public.

## Cloudflare

Follow Cloudflare's Workers guidance (the `cloudflare:workers-best-practices` and `cloudflare:wrangler` skills, when the session has them). Pin `compatibility_date` in `wrangler.jsonc`. Set `WRANGLER_SEND_METRICS=false` for scripted runs so Wrangler never stops on a prompt.
