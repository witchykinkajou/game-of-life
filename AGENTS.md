# AGENTS.md: router

Read this first in every session. It tells you where things live. It does not repeat them.

## What this repo is

Game of Life: a self-hosted app that turns one player's daily life into a game of skill trees, nodes, XP and a character level, with one-tap check-ins from iOS Shortcuts and an AI game master. A Cloudflare Worker (Hono, D1), saved to the iPhone home screen. Season 1 runs 2027-01-01 to 2027-03-31. The repo is public and open source (MIT, [LICENSE](LICENSE)): anyone can deploy their own copy, one player per deploy. No real personal data in it, ever. How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md).

## The docs that outrank everything

| Doc | What it decides | Who edits it |
|---|---|---|
| [SPEC.md](SPEC.md) | the design, the seven design rules, the build order, what's left out of Season 1 | the maintainer only |
| [docs/system/game-rules.md](docs/system/game-rules.md) | the design rules as testable invariants, and the readings used where SPEC.md is open | Game Designer persona; the maintainer overrules |

**Decisions that override the plan** (Rob, date):
- Stack: Cloudflare Workers, Hono, D1 (Rob, 2026-12-09)
- Night budget: no issue cap, stop at 06:00, relaunch after usage limits (Rob, 2026-12-09)

## How work happens

| You are... | Load |
|---|---|
| Running the night shift (unattended). This is the maintainer's own agent workflow, kept as an example: [docs/night-shift/README.md](docs/night-shift/README.md) | [docs/night-shift/AGENT_LOOP.md](docs/night-shift/AGENT_LOOP.md), then [PROJECT.md](docs/night-shift/PROJECT.md) |
| Running a review sub-agent | [docs/night-shift/REVIEW_PERSONAS.md](docs/night-shift/REVIEW_PERSONAS.md), then your persona's owned docs |
| Writing or rewriting a Linear issue | [docs/night-shift/ISSUE_STANDARD.md](docs/night-shift/ISSUE_STANDARD.md) |
| In an interactive day-shift session with the maintainer | This file, then whatever they point at. Postmortems: AGENT_LOOP.md § Day shift. New feature ideas mid-season go on the patch-notes list (SPEC.md rule 7), not into code |

## System docs (read the ones your task touches)

| Doc | Covers | Owning persona |
|---|---|---|
| [docs/system/game-rules.md](docs/system/game-rules.md) | areas, nodes, targets, XP, levels, the invariants | Game Designer |
| [docs/system/ui.md](docs/system/ui.md) | screen principles, banned words, states | Designer |
| [docs/system/architecture.md](docs/system/architecture.md) | stack, code shape, tables, routes, bindings | Architect |
| [docs/system/privacy.md](docs/system/privacy.md) | where real data may live, access, logs | Privacy |
| [docs/system/conventions.md](docs/system/conventions.md) | TypeScript, tests, commands, commits | Code Expert |
| [docs/system/runbook.md](docs/system/runbook.md) | what the player runs by hand: testing, deploy, Shortcuts | Human Advocate |

When a change alters how something works, update the owning doc in the same commit.

## Hard rules

See [PROJECT.md § Hard rules](docs/night-shift/PROJECT.md) and AGENT_LOOP.md § Rules that hold in every project. Interactive sessions follow them too.

## Commands

```
scripts/check.sh            # the commit gate
pnpm dev                    # local app on http://localhost:8787 (after the scaffold issue)
scripts/night-shift.sh      # tonight's run, with relaunch after usage limits (the maintainer starts it)
```

## Files the night shift writes

- [CHANGELOG.md](CHANGELOG.md): one entry per issue completed
- [TODO.md](TODO.md): unrelated things noticed along the way, and patch-notes ideas, for the maintainer
- `docs/night-shift/reports/YYYY-MM-DD.md`: the morning report
