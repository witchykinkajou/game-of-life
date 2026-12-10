# Changelog

One entry per completed issue, newest first: `- XX-N title: what Rob can now do.`

## Unreleased

- B-148 Game rules as pure, tested logic: `pnpm test test/game --reporter=verbose` shows each rule in game-rules.md passing, and every game number is in `src/game/config.ts`.
- B-147 Scaffold the Worker app and the full gate: `pnpm dev` shows the twelve areas in three groups from a local D1, the page can go on the iPhone home screen, and `scripts/check.sh` runs typecheck, lint, vitest and Playwright.
