# Changelog

One entry per completed issue, newest first: `- XX-N title: what Rob can now do.`

## Unreleased

- B-150 Home screen: level and XP, active nodes, start, finish, shelve: `/` shows your level and XP to the next one, up to 3 active nodes with their progress, and what you can start by area. Start, Finish and Shelve each take one tap; a fourth start is refused; finishing a full-game node says "+XP" and unlocks the next level. The area list moved to All areas.
- B-149 Add a branch and its levels by hand: tap an area on `/`, fill in the branch and its levels (targets, rewards, and XP in full-game areas), and land on the new branch with level 1 available and the rest locked.
- B-148 Game rules as pure, tested logic: `pnpm test test/game --reporter=verbose` shows each rule in game-rules.md passing, and every game number is in `src/game/config.ts`.
- B-147 Scaffold the Worker app and the full gate: `pnpm dev` shows the twelve areas in three groups from a local D1, the page can go on the iPhone home screen, and `scripts/check.sh` runs typecheck, lint, vitest and Playwright.
