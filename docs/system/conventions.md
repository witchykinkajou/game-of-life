# Conventions

<!-- Owner: Code Expert persona. The scaffold issue fills in anything marked "set by the scaffold". -->

## TypeScript

- `strict: true`, plus `noUncheckedIndexedAccess`. No `any`, no `as` casts that hide a type, no `@ts-ignore` or `@ts-expect-error`, no `eslint-disable`. Each one is an automatic CHANGES in review.
- Validate input at the boundary (request bodies, form posts, query strings) with a schema, and pass typed values inward.
- Errors at boundaries (D1, request parsing) return typed results or a clear HTTP status. No silent catches.
- Small functions with plain names. Comments only where the why isn't obvious.

## Tests

- Tests are written first and fail for the right reason before the code exists (AGENT_LOOP.md steps 4 and 5).
- `test/game/`: one test file per area of `src/game/`. Each invariant in [game-rules.md](game-rules.md) has a test whose name starts with the invariant, e.g. `effort areas are never scored: finishing an effort node adds no XP event`.
- `test/routes/`: routes and queries against local D1 with migrations applied, a fresh database per test file.
- `e2e/`: Playwright at 390px and 1280px for every screen and flow an issue names. Report screenshots go to `docs/night-shift/reports/YYYY-MM-DD/`, never into a folder Playwright writes on every run.
- Never skip a test, never loosen a check. A flaky test goes in TODO.md with its name and error.

## Commands (set by the scaffold)

```
pnpm dev          # wrangler dev, local D1, http://localhost:8787
pnpm check        # typecheck, lint, test, e2e
pnpm typecheck
pnpm lint
pnpm test
pnpm e2e
pnpm db:migrate:local
pnpm cf:deploy    # Rob only, never the night shift
```

## Commits

Conventional commits with the Linear id: `feat(B-123): add one-tap check-ins`. Types: `feat`, `fix`, `test`, `docs`, `chore`. The body, for Rob a week from now: what changed, why, structure changes (or "none"), what was tested and what wasn't. No real personal data in a message: the repo is public.

## Cloudflare

Follow Cloudflare's Workers guidance (the `cloudflare:workers-best-practices` and `cloudflare:wrangler` skills, when the session has them). Pin `compatibility_date` in `wrangler.jsonc`. Set `WRANGLER_SEND_METRICS=false` for scripted runs so Wrangler never stops on a prompt.
