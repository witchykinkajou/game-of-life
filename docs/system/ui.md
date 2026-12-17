# UI

<!-- Owner: Designer persona. Each issue describes its screens in words; this file holds the principles every screen follows. -->

## Where it's used

On Rob's iPhone, launched from the home screen like an app. **390px is the main target.** At 1280px the same screens sit in one centred column (max about 480px wide); no separate desktop layout.

## Principles

1. **Check-ins first.** The home screen shows today's one-tap check-ins and the active nodes without scrolling at 390px. A check-in is one tap, with no confirm step and no form. "Without scrolling" is measured at 390 x 797: the iPhone screen less the status bar, which sits above the page in the home-screen app. Keep cards compact: today's check-ins share this first screen. **Reading (B-151):** today's check-ins sit directly under the level header and any notice (and the next node after a finish), above Active, so they are on the first screen in every state. One row per tracker, 44px, on one line: the tracker button (outlined; tinted with "· In" once it's in today) and, when in, an outlined Undo beside it. A long tracker label wraps inside its button. Three active cards and their check-ins don't all fit in 797px. When they don't, the check-ins win: every active card's title is on the first screen, and the last card's buttons may need a scroll. With a notice showing as well (a refused Start at the cap), the last card's title may need a scroll too.
2. **Calm, not a slot machine.** No confetti, sounds, badges or pop-ups. Finishing a node gets one plain line ("Finished: Run a mile without stopping. +40 XP") and the next node to choose from.
3. **Effort areas look different on purpose.** No XP, points, numbers that grade, percentages or progress bars there. Effort is said in words: "5 of the last 7 days", "Started 12 days ago". See [game-rules.md](game-rules.md) invariant 1.
4. **Nothing goes down on screen.** No red, no "missed", no broken-streak language, no counters that reset. A gap simply isn't mentioned.
5. **Thumb-sized.** Tap targets at least 44px. The main actions sit in the bottom half of the screen. An action that can't be undone (Finish) is the filled button. The one beside it that can be undone (Shelve) is outlined, with at least 0.75rem between them. **Reading (2026-12-17):** Finish on an active card is a filled link to the finish step, which asks before anything is saved: Finish (filled, the one that can't be undone) above Not yet (outlined, back home). The same pattern asks before a branch is deleted: Delete branch (filled) above Keep it (outlined). A check-in still has no confirm step (principle 1). **Reading (B-153):** Sign out is an outlined button at the very bottom of the home screen, below Available and the empty state, so the first screen doesn't change.
6. **Plain words.** Rob's writing rules: short, specific, no em dashes. Sentence case. No emoji in headings.

## Banned words

- On any screen: streak, missed, failed, behind, overdue, penalty.
- In an `effort` or `undecided` area: XP, points, score, grade, rank, percent, level-up.

## States every screen handles

Empty (first run, nothing added yet: say what to do next), the 3-active cap reached, long titles (wrap, never overflow), and an error from the server (one plain sentence, and the tap can be retried; a page that fails to load shows a "Try again" link, because the home-screen app has no reload button). The home screen also handles being left open: when the app comes back to the foreground it fetches itself again, so a check-in never shows "In" for yesterday. **Reading (B-153):** a missing secret shows one sentence and a "Try again" link to `/`, with no passphrase field. If the session ends while the home screen is open, the next tap, or the app coming back to the front, shows the sign-in form in place of the home screen. That tap isn't saved, and signing in lands back on `/`.

## Level states

A level's state always shows as its word: Locked, Available, Active, Shelved or Done. The word sits in a small pill whose shape changes with the state: filled for Active, outlined in the accent colour for Available, dashed for Shelved, a faint outline for Done, and no outline for Locked. Colour may add to the word, never replace it. No state is red or struck through (principle 4). A level's target is labelled "Target:", so it never reads as progress.

## Forms

- Every control has a visible label. Optional fields say "(optional)".
- Errors come from the server, next to the field, in the normal text colour. A page with errors opens with one sentence linking to the first. The form has `novalidate`, so there are no browser pop-ups.
- Enter saves: the save button is the form's first submit button.
- Every page links home: the app has no back button. **Reading (B-153):** the sign-in page is the exception, since nothing else opens while signed out. It has one field, so its one error sits under the field with no summary sentence above it.
- Numbers use a text field with `inputmode="numeric"`, so the iPhone shows the number pad and the server does the checking.
- **Reading (2026-12-17):** the edit-branch form is the add-branch form filled in, at `/branches/:id/edit`. A started level shows only Title, Finish line and Reward as fields, its target and XP as text, and one hint saying why. Every other saved level has a "Remove this level" checkbox, with its label as part of a 44px target. The branch page ends with Edit branch and Delete branch, both outlined.
- **Reading:** "from an area" means from the area's page, `/areas/<slug>` (opened from Tree on the home screen), which lists its branches, each name linking to its branch page, and ends with an "Add a branch" button (B-152). "Add a branch" on the home screen opens `/areas`, where each area's name links straight to its add-branch form (B-149; moved off `/` in B-150).

## Look

System font stack. One accent colour. Light and dark follow the phone's setting (`prefers-color-scheme`). Safe-area padding for the iPhone notch and home bar (`env(safe-area-inset-*)`), and `viewport-fit=cover`. Error pages use the same layout as every other page. Status bar style is `default`, with `theme-color` set for light and dark.
