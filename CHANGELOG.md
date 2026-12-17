# Changelog

One entry per completed issue, newest first: `- XX-N title: what Rob can now do.`

## Unreleased

- B-163 Apple Health and arrivals check in through Shortcut automations: `POST /api/checkins` takes `"day": "yesterday"` and `"source": "health"` or `"location"`, so a 9:00 automation checks in yesterday's steps, sleep, exercise and mindful minutes when they meet thresholds set in the Shortcut, and arriving at a saved place checks in its tracker. No health figures or places reach the app. runbook.md § Apple Health and § Arrivals have the steps.
- B-152 Tree view of every area, branch and level: tap Tree on `/` to see the twelve areas with their branch counts and active levels, then an area to see each branch's levels in order with their state, finish line, target, reward, and XP only in full-game areas.
- B-153 Sign-in, Shortcut token, deploy runbook: the app asks for one passphrase once per device and keeps you signed in for a year (Sign out is at the bottom of home). A Shortcut sends its token in an Authorization header. Every page, form post and the Shortcut route refuse without them, and nothing works while a secret is missing. runbook.md § Deploy has the exact steps for B-154.
- B-151 One-tap check-ins, in the app and from an iOS Shortcut: a Today section on `/` has one button per tracker your active nodes count. One tap checks it in with no reload and moves the card's progress; Undo takes back today's. A Shortcut checks in with one POST to `/api/checkins` (runbook.md § iOS Shortcuts), using the Shortcut code shown on the branch page.
- B-150 Home screen: level and XP, active nodes, start, finish, shelve: `/` shows your level and XP to the next one, up to 3 active nodes with their progress, and what you can start by area. Start, Finish and Shelve each take one tap; a fourth start is refused; finishing a full-game node says "+XP" and unlocks the next level. The area list moved to All areas.
- B-149 Add a branch and its levels by hand: tap an area on `/`, fill in the branch and its levels (targets, rewards, and XP in full-game areas), and land on the new branch with level 1 available and the rest locked.
- B-148 Game rules as pure, tested logic: `pnpm test test/game --reporter=verbose` shows each rule in game-rules.md passing, and every game number is in `src/game/config.ts`.
- B-147 Scaffold the Worker app and the full gate: `pnpm dev` shows the twelve areas in three groups from a local D1, the page can go on the iPhone home screen, and `scripts/check.sh` runs typecheck, lint, vitest and Playwright.
