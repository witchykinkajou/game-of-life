# TODO

Things the night shift noticed but didn't fix, for Rob. Newest first, under a dated heading.

## 2026-12-17

- Branch edit and delete (day shift) list each branch under its area on All areas (`/areas`), the only way to reach a branch page today. B-152 (PR #5) replaces All areas with the tree. Whoever merges B-152 after this should link each branch on its area page to `/branches/:id`, or Edit and Delete branch can't be reached. The same merge touches `src/views/BranchPage.tsx` (B-152's pill styles) and `e2e/home.spec.ts`.
- In the cloud session that built branch edit, `e2e/checkins.spec.ts` "three trackers fit the first screen" failed at 390 by 11px (808 of 797) on PR #6's branch before any change, from Linux fonts. It passes on the Mac where the night shift runs; worth a look if it ever fails there.

## 2026-12-10

- `/sign-in` has no rate limit (B-153 left it out of scope). Anyone who finds the address can guess passphrases as fast as they like, so the passphrase is four or more random words (runbook.md § Deploy). A Cloudflare rate-limiting rule on `POST /sign-in` (a dashboard setting on your account, so a `Do` issue) or a Workers Rate Limiting binding (a `Build` issue) would close it.
- B-152 (PR #5) and B-153 change the same files. Whichever merges second needs: B-152's route tests (`test/routes/tree.test.ts`, `tree-empty.test.ts`) switched to `signedIn` from `test/helpers/request.ts`; its `playwright.config.ts` given the `*-sign-in` setup projects ahead of its first-run project; and `src/index.ts` merged by hand with `requireSignIn` kept first.
- A tracker's Shortcut code shows on its branch page, but nothing links to a branch page yet: you see it right after Save, or you work it out from the rule (the tracker's words, lowercase, hyphens). B-152's tree should link each branch, which fixes this.

## 2026-12-09

- Upgrades to take between seasons, not now: Hono 4 to 5, Vitest 4.1 to 5, TypeScript 6.0 to 7 (once typescript-eslint supports it). Each is a new major the scaffold didn't adopt on its first night.
- B-147's spec named `@cloudflare/vitest-pool-workers`. It has been renamed `@cloudflare/vitest-plugin` and the old name is deprecated, so the scaffold uses the new one. Future specs can name the new package.

## Design questions

Disagreements with a plan doc the night shift isn't allowed to edit.
