# Changelog

One entry per completed issue, newest first: `- XX-N title: what Rob can now do.`

## Unreleased

- B-152 Tree view of every area, branch and level: tap Tree on `/` to see the twelve areas with their branch counts and active levels, then an area to see each branch's levels in order with their state, finish line, target, reward, and XP only in full-game areas.
- B-149 Add a branch and its levels by hand: tap an area on `/`, fill in the branch and its levels (targets, rewards, and XP in full-game areas), and land on the new branch with level 1 available and the rest locked.
- B-148 Game rules as pure, tested logic: `pnpm test test/game --reporter=verbose` shows each rule in game-rules.md passing, and every game number is in `src/game/config.ts`.
- B-147 Scaffold the Worker app and the full gate: `pnpm dev` shows the twelve areas in three groups from a local D1, the page can go on the iPhone home screen, and `scripts/check.sh` runs typecheck, lint, vitest and Playwright.
