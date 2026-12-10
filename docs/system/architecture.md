# Architecture

<!-- Owner: Architect persona. Rob chose the stack on 2026-12-09. Any structure change (PROJECT.md § Review kinds) is recorded here in the same commit. -->

## Stack

- **Runtime:** one Cloudflare Worker, TypeScript, [Hono](https://hono.dev) for routing.
- **Pages:** server-rendered with Hono JSX. No client framework and no bundler beyond what Wrangler does. A few lines of plain client script are fine where a tap must not reload the page.
- **Data:** Cloudflare D1 (SQLite). Schema changes are numbered SQL files in `migrations/`, applied with `wrangler d1 migrations apply`.
- **Static files:** Workers static assets from `public/`: CSS, the web app manifest, icons. The app is saved to the iPhone home screen, so it needs a manifest and an apple-touch-icon.
- **Later, not now:** Cron Triggers for daily pulls, the Claude API for the game master, webhook routes for Strava. Each comes with its own issue.
- **Tooling:** pnpm, Node 26, Wrangler as a dev dependency (never a global install), vitest with `@cloudflare/vitest-pool-workers` so tests run in the Workers runtime against a local D1, Playwright for screens, ESLint, `tsc --noEmit`.

## Shape

```
src/
  index.ts        Hono app: mounts routes and middleware, nothing else
  game/           pure game logic, no I/O: states, targets, XP, levels, config.ts
  db/             typed D1 queries, one file per table group
  routes/         pages and API handlers
  views/          Hono JSX components and layout
migrations/       numbered D1 SQL files
public/           CSS, manifest, icons
test/             vitest (unit and integration)
e2e/              Playwright
scripts/          check.sh (the gate), night-shift.sh (the kickoff)
```

Rules:

- **Game logic is pure.** Everything in [game-rules.md](game-rules.md) is decided in `src/game/` by functions that take plain data and return plain data. Routes load data, call `src/game/`, and save the result. That's what makes the invariants testable without a database.
- **One way into the database.** Only `src/db/` runs SQL. Every query is parameterised.
- **Times.** Store instants as ISO-8601 UTC text. A check-in's day is a local date (`YYYY-MM-DD`) in Rob's time zone, `America/Detroit`, set in `src/game/config.ts`. A check-in just after midnight counts for the new day.

## Bindings and secrets

| Name | Kind | Purpose | Set by |
|---|---|---|---|
| `DB` | D1 binding | the database | `wrangler.jsonc`, local in dev and tests |

Secrets added later (sign-in passphrase, Shortcut token) are listed here when their issue lands. Local values go in `.dev.vars`, which git ignores. Production values are set by Rob with `wrangler secret put`.

## Tables

Recorded here as each issue adds them. Proposed for the core loop:

- `areas` (seeded, 12 rows): id, slug, name, mode, sort
- `branches`: id, area_id, name, goal, reward, deadline, created_at
- `nodes`: id, branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state, started_at, finished_at
- `trackers`: id, slug, label, created_at
- `checkins`: id, tracker_id, day, source, created_at, unique on (tracker_id, day)
- `xp_events`: id, node_id, amount (check amount > 0), reason, created_at. Append-only.

## Routes

Recorded here as each issue adds them.

## Deploy

Rob deploys, never the night shift: [runbook.md](runbook.md) § Deploy.
