# Conventions

<!-- Owner: Code Expert persona. The scaffold issue fills in anything marked "set by the scaffold". -->

## TypeScript

- `strict: true`, plus `noUncheckedIndexedAccess`. No `any`, no `as` casts that hide a type, no `@ts-ignore` or `@ts-expect-error`, no `eslint-disable`. Each one is an automatic CHANGES in review.
- Validate input at the boundary (request bodies, form posts, query strings) with a schema, and pass typed values inward.
- Form posts are read with `c.req.parseBody()` with no type argument and no annotation on the result: its generic is an unchecked cast that lint can't see. Each field is narrowed with `typeof value === "string"`. Field names never end in `[]` or contain `.`, which Hono turns into arrays and objects. Numbers must match `^\d+$` and be safe integers.
- Errors at boundaries (D1, request parsing) return typed results or a clear HTTP status. No silent catches.
- In `src/game/`, anything Rob can cause (starting a fourth node, finishing a locked one, a target that can't be met) returns a typed refusal with a reason and a message. Input only a bug can produce (a malformed date, an invalid target, negative XP) throws a `RangeError`. Routes check first, with `checkTarget` and `isLocalDate`, so bad input gives a clear status, never the 500 page.
- Small functions with plain names. Comments only where the why isn't obvious.
- D1 rows are parsed, never typed with `.all<T>()` or `.first<T>()` (a hidden cast).
- A runtime API the installed types don't declare (Vite's `import.meta.glob` in tests) gets a narrow ambient declaration in `test/*.d.ts` whose results are `unknown`, narrowed at runtime. Never declare the hoped-for type. Never add a package only for its types without a Structure review.
- Lint enforces the bans: `consistent-type-assertions: never`, `ban-ts-comment` for all `@ts-` directives, `noInlineConfig` (an `eslint-disable` comment can't take effect). Every file is linted with full types. `pnpm typecheck` covers `tsconfig.json` (src), `test/tsconfig.json` and `tsconfig.node.json` (e2e, configs, scripts).

## Tests

- Tests are written first and fail for the right reason before the code exists (AGENT_LOOP.md steps 4 and 5).
- `test/game/`: one test file per area of `src/game/`. Each invariant in [game-rules.md](game-rules.md) has a test whose name starts with the invariant, e.g. `effort areas are never scored: finishing an effort node adds no XP event`.
- `test/game/no-streaks.test.ts` reads `src/` and `migrations/` as raw text: `streak` and `consecutive`, in any case, may not appear there, comments included.
- `test/routes/`: routes against local D1 with migrations applied, a fresh database per test file.
- `test/db/`: queries against local D1. Storage is fresh per test file, not per test: a test that changes the schema or breaks the data goes in its own file.
- `e2e/`: Playwright at 390px and 1280px (projects `390` and `1280`, sizes in `e2e/env.ts`) for every screen and flow an issue names. It starts its own `wrangler dev` on port `E2E_PORT` (default 8799, checked in `e2e/env.ts`) with its own D1 state in `.wrangler/e2e`, wiped and migrated each run. When two worktrees run the gate at once, each sets its own port: `E2E_PORT=8798 scripts/check.sh`. Report screenshots: `REPORT_SHOTS=docs/night-shift/reports/YYYY-MM-DD pnpm e2e` saves `<ISSUE>-<state>-<390|1280>-<light|dark>.png` (the page's width, in any project) through `e2e/shots.ts`. The gate never sets `REPORT_SHOTS`, so it never writes into `docs/`.
- `e2e/*.first.spec.ts`: a spec that needs the empty database. The `first` project runs it before `390` and `1280`, which depend on it, so if it fails they don't run. It sets each width itself with `test.use(widths["390"])` and `test.use(widths["1280"])` from `e2e/env.ts`, runs serially, and leaves the database as it found it.
- Rows no route can make yet (a level's state) come from `e2e/fixtures/<name>.sql`, loaded with `wrangler d1 execute DB --local --persist-to .wrangler/e2e --file ...` (never `--remote`). Every row has `created_at` `2000-01-01T00:00:00.000Z`, and `<name>-cleanup.sql` deletes exactly those rows in `afterAll`. Once a route can make a row, the spec uses the route. Vitest fixtures save through `src/db/` and set states with SQL (`test/tree-fixtures.ts`).
- Never skip a test, never loosen a check. A flaky test goes in TODO.md with its name and error.

## Commands

```
pnpm install            # also generates worker-configuration.d.ts and installs Playwright's Chromium
pnpm dev                # wrangler dev, local D1, http://localhost:8787
pnpm check              # typecheck, lint, test, e2e (scripts/check.sh adds the writing lint)
pnpm typecheck          # wrangler types, then tsc on all three tsconfigs
pnpm lint               # eslint, no warnings allowed
pnpm test               # vitest in the Workers runtime
pnpm e2e                # Playwright, its own wrangler dev on port E2E_PORT (default 8799)
pnpm db:migrate:local   # apply migrations/ to the local dev database
pnpm cf:typegen         # wrangler types, after any wrangler.jsonc change
pnpm cf:deploy          # Rob only, never the night shift
```

## Commits

Conventional commits with the Linear id: `feat(B-123): add one-tap check-ins`. Types: `feat`, `fix`, `test`, `docs`, `chore`. The body, for Rob a week from now: what changed, why, structure changes (or "none"), what was tested and what wasn't. No real personal data in a message: the repo is public.

## Cloudflare

Follow Cloudflare's Workers guidance (the `cloudflare:workers-best-practices` and `cloudflare:wrangler` skills, when the session has them). Pin `compatibility_date` in `wrangler.jsonc`. Set `WRANGLER_SEND_METRICS=false` for scripted runs so Wrangler never stops on a prompt.
