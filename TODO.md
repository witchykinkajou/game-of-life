# TODO

Things the night shift noticed but didn't fix, for Rob. Newest first, under a dated heading.

## 2026-12-10

- After B-150 and B-152 both merge: B-150's temporary "All areas" link on `/` becomes B-152's Tree link (B-152 outcome), and the Tree link B-152 put above the heading on `/` goes wherever the new home screen wants it.
- After the merge, fold the B-149 branch page onto B-152's `src/views/LevelCard.tsx`: `BranchPage.tsx` still has its own copy of the state words and shows the target unlabelled ("Walked 20 minutes: 3 of the last 7 days"), which can read as effort already counted (game-rules.md, Reading). `HomePage.tsx` can use `src/views/modes.ts` for its groups. The `mode === "full"` checks in `BranchPage.tsx`, `BranchForm.tsx`, `routes/branch-form.ts` and `game/xp.ts` can call `isScored` from `src/game/areas.ts`. All left alone tonight to keep the merge with B-150 clean.

## 2026-12-09

- Branches can't be edited or deleted yet (B-149 left it out on purpose). A typo in a level means starting over with a fresh local database (runbook.md). Worth an issue before Season 1.
- Upgrades to take between seasons, not now: Hono 4 to 5, Vitest 4.1 to 5, TypeScript 6.0 to 7 (once typescript-eslint supports it). Each is a new major the scaffold didn't adopt on its first night.
- B-147's spec named `@cloudflare/vitest-pool-workers`. It has been renamed `@cloudflare/vitest-plugin` and the old name is deprecated, so the scaffold uses the new one. Future specs can name the new package.

## Design questions

Disagreements with a plan doc the night shift isn't allowed to edit.
