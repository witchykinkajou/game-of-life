# TODO

Things the night shift noticed but didn't fix, for Rob. Newest first, under a dated heading.

## 2026-12-17

- In the cloud session that built branch edit, `e2e/checkins.spec.ts` "three trackers fit the first screen" failed at 390 by 11px (808 of 797) on PR #6's branch before any change, from Linux fonts. It passes on the Mac where the night shift runs; worth a look if it ever fails there.

## 2026-12-10

- `/sign-in` has no rate limit (B-153 left it out of scope). Anyone who finds the address can guess passphrases as fast as they like, so the passphrase is four or more random words (runbook.md § Deploy). A Cloudflare rate-limiting rule on `POST /sign-in` (a dashboard setting on your account, so a `Do` issue) or a Workers Rate Limiting binding (a `Build` issue) would close it.
- After the merge, fold the B-149 branch page onto B-152's `src/views/LevelCard.tsx`: `BranchPage.tsx` still has its own copy of the state words and shows the target unlabelled ("Walked 20 minutes: 3 of the last 7 days"), which can read as effort already counted (game-rules.md, Reading). `HomePage.tsx` can use `src/views/modes.ts` for its groups. The `mode === "full"` checks in `BranchPage.tsx`, `BranchForm.tsx`, `routes/branch-form.ts` and `game/xp.ts` can call `isScored` from `src/game/areas.ts`. All left alone tonight to keep the merge with B-150 clean.

## 2026-12-09

- Upgrades to take between seasons, not now: Hono 4 to 5, Vitest 4.1 to 5, TypeScript 6.0 to 7 (once typescript-eslint supports it). Each is a new major the scaffold didn't adopt on its first night.
- B-147's spec named `@cloudflare/vitest-pool-workers`. It has been renamed `@cloudflare/vitest-plugin` and the old name is deprecated, so the scaffold uses the new one. Future specs can name the new package.

## Design questions

Disagreements with a plan doc the night shift isn't allowed to edit.
