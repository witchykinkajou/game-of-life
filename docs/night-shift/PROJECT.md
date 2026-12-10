# PROJECT.md: what the night shift needs to know about Game of Life

<!-- Project-owned. Set up from the night-shift kit on 2026-12-09. AGENT_LOOP.md reads every section below by name, so keep the headings. Write "none" rather than deleting a section. -->

## What this is

Game of Life is Rob's personal app that turns daily life into a game: each area of life is a skill tree, nodes are small challenges with a clear finish line, and XP adds up to a character level that never goes down. It's a web app saved to the iPhone home screen, fed by one-tap iOS Shortcuts and, later, data sources. One player: Rob.

The current stretch is **build order step 1, the core loop**: nodes, one-tap check-ins, XP, character level, a simple tree view ([SPEC.md § Season 1 plan](../../SPEC.md#season-1-plan)). Goal-to-branch and the Sunday review (step 2) and data sources (step 3) come after, in their own issues. Season 1 starts 2027-01-01 and doesn't move.

**Plan docs, in order of authority:**
1. [SPEC.md](../../SPEC.md): the design. Its seven design rules are Rob's and each was agreed one by one. Rob only.
2. [docs/system/game-rules.md](../system/game-rules.md): the design rules turned into checkable invariants, and the readings the night shift uses where SPEC.md is still open.
3. [docs/system/architecture.md](../system/architecture.md): the stack and the shape of the code.

If a task conflicts with one, don't do it: add a line to TODO.md.

## Tracker

- **Linear workspace:** 21st Street Plant (linear.app/witchykinkajou)
- **Team:** B (Build) **Project:** Game of Life
- **Ready label:** `ready-for-agent`. The night shift takes an issue only when it's `Todo` and has this label.
- **Statuses:** Backlog (draft, ignored), Todo, In Progress, In Review, Done
- **Linear tools:** `mcp__claude_ai_Linear__`. Prep step 2's `whoami` check catches a wrong workspace.

## Workspace

- **Where:** worktree at `/Users/rk-work/orca/workspaces/game-of-life/night`. **Never the main clone** at `/Users/rk-work/vaults/life/projects/active/game-of-life`: it lives inside Rob's Obsidian vault, so a night branch, `node_modules` or `.wrangler/` there would land in the vault.
- **Base branch:** `main`
- **Night branch prefix:** `night/`
- **Remote and PRs:** `origin` (github.com/witchykinkajou/game-of-life, **public**), `gh pr create`

## Preflight

```
test "$(git rev-parse --show-toplevel)" = /Users/rk-work/orca/workspaces/game-of-life/night
command -v node && command -v pnpm && command -v gh
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 26 ? 0 : 1)'   # Node 26+
gh auth status
```

## Gate

```
scripts/check.sh
```

What it runs, in order: the writing lint (no em dashes in tracked text, SPEC.md aside), then, once `package.json` exists, `pnpm check`: typecheck, lint, unit and integration tests (vitest in the Workers runtime, local D1), then Playwright against a local `wrangler dev`. Until the scaffold issue lands, only the writing lint runs.

**What counts as a test here:** vitest for game logic (pure functions in `src/game/`, one test per design rule it enforces) and for routes and queries (against local D1, migrations applied). Playwright for every screen and flow a spec names, at 390px and 1280px. A design rule from SPEC.md that the code enforces has a test named after the rule.

**What the night shift never runs:** `wrangler deploy` or `pnpm cf:deploy`, `wrangler login`, `wrangler secret`, any `wrangler d1` command with `--remote`, or anything else that touches Rob's Cloudflare account or the live database. No real Claude, Strava, Google or Apple calls, in tests or otherwise.

## Review kinds

- **UI:** yes. 390px (iPhone, the main target) and 1280px. Screens are described in each issue; principles and banned words are in [docs/system/ui.md](../system/ui.md).
- **Structure:** a new table, column or migration; a new route or API endpoint; a new dependency; a new Worker binding, secret or cron; a new folder under `src/`.
- **Content:** any seeded data (areas, trackers, example nodes), the XP and level numbers in `src/game/config.ts`, and any word shown in an effort-only area.

## Hard rules

1. **SPEC.md's design rules are law.** Never score an effort-only area. XP and levels never go down. No daily streaks, ever: targets are rolling. Data never earns XP by itself. At most 3 active nodes. Each rule the code touches has a test. See [game-rules.md](../system/game-rules.md).
2. **Build order.** Only the step the issue names. Nothing from "Left out of Season 1" (automated rewards, comeback bonuses, season resets, polish). A good idea that isn't in an issue goes in TODO.md as a patch-notes idea, never into code (SPEC.md rule 7).
3. **The repo is public.** No real personal data anywhere in it: not in fixtures, seeds, tests, screenshots, commits, PR bodies or reports. Fixtures are invented and plain ("Read a book", "Walk 20 minutes"). Never put Rob's real goals, people's names, places, health or money figures in the repo or in Linear.
4. **Never touch Cloudflare.** Local only: `wrangler dev`, local D1. Deploying, secrets and the live database are Rob's (a `Do` issue).
5. **No secrets in the repo.** Local secrets live in `.dev.vars`, which git ignores. Tests use made-up values.
6. **Rob's writing rules** in docs, reports, commit messages and UI copy: no em dashes, short, specific. The gate's writing lint enforces em dashes.

## Files

- **Rob's, never edited by the night shift:** SPEC.md, README.md, the Decisions block in AGENTS.md
- **Read-only:** none
- **Never read:** the main clone in the vault, and anything else in `~/vaults/`
- **Night shift writes:** CHANGELOG.md, TODO.md, docs/night-shift/reports/, and the system docs under docs/system/ (each owned by a persona)

## Commits

Conventional commits with the Linear id: `feat(B-123): ...`, `fix(B-123): ...`, `test(B-123): ...`, `docs(B-123): ...`, `chore: ...` for gate-baseline fixes. The body says what changed, why, any structure change, and what was and wasn't tested. Details in [docs/system/conventions.md](../system/conventions.md).

## Budget

- **Max issues per night:** no cap (Rob, 2026-12-09: "6 issues at least"). Keep taking eligible issues until the stop time.
- **Stop picking new work after:** 06:00 America/Detroit. Finish the step you're on, then write the report.
- **Usage limits:** do what AGENT_LOOP.md § Usage limits says. The kickoff script waits for the limit to reset and relaunches the run on the same branch, until 06:00. A relaunched run resumes the `In Progress` issue first.
- **Model and effort:** session defaults.

## Kickoff

```
cd /Users/rk-work/orca/workspaces/game-of-life/night && caffeinate -i scripts/night-shift.sh
```

`scripts/night-shift.sh` runs `claude -p --permission-mode auto` with the night-shift prompt, logs to `~/.night-shift/game-of-life/`, and after a usage limit or API error waits 15 minutes and relaunches, until the report exists or it's 06:00.

## Kit

- **kit-version:** 1.0.0
- **Local changes to kit-owned files:** none. The relaunch-after-limit behaviour lives in `scripts/night-shift.sh`, not in AGENT_LOOP.md.
