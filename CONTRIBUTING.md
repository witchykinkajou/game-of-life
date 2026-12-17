# Contributing

Game of Life is a self-hosted app: each player deploys their own copy to their own Cloudflare account. Issues and pull requests are welcome.

## Before you start

- Read [AGENTS.md](AGENTS.md). It routes to every doc, human or agent.
- The design lives in [SPEC.md](SPEC.md). Its seven design rules are the game. A change that bends one (scoring an effort area, a streak, XP that can go down) needs a SPEC.md change first, which the maintainer decides. New feature ideas during a season go on the patch-notes list (SPEC.md rule 7).
- [docs/system/game-rules.md](docs/system/game-rules.md) turns the rules into invariants. Each one has a test. Keep it that way.

## Run it

1. Node 26 or later and pnpm (`corepack enable`).
2. `pnpm install`
3. `cp .dev.vars.example .dev.vars` (made-up local values only)
4. `pnpm db:migrate:local`, then `pnpm dev`. The app is on http://localhost:8787.

## Before a pull request

- `scripts/check.sh` passes: typecheck, lint, unit tests, Playwright at 390px and 1280px, and the writing lint.
- **No real personal data, anywhere.** The repo is public. Fixtures, seeds, tests, screenshots, docs, commit messages and PR text use invented, plain examples: "Read a book", "Walk 20 minutes", "Call a friend". No real names, places, employers, amounts or health figures. Details: [docs/system/privacy.md](docs/system/privacy.md).
- When a change alters how something works, update the doc that owns it ([AGENTS.md](AGENTS.md) § System docs) in the same commit.
- Writing: short, specific, sentence case, no em dashes (the gate checks).
- Commits: conventional style, `feat: add one-tap check-ins` ([docs/system/conventions.md](docs/system/conventions.md)).

## License

By contributing you agree your work is released under the [MIT License](LICENSE).
