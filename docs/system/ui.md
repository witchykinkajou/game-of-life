# UI

<!-- Owner: Designer persona. Each issue describes its screens in words; this file holds the principles every screen follows. -->

## Where it's used

On Rob's iPhone, launched from the home screen like an app. **390px is the main target.** At 1280px the same screens sit in one centred column (max about 480px wide); no separate desktop layout.

## Principles

1. **Check-ins first.** The home screen shows today's one-tap check-ins and the active nodes without scrolling at 390px. A check-in is one tap, with no confirm step and no form.
2. **Calm, not a slot machine.** No confetti, sounds, badges or pop-ups. Finishing a node gets one plain line ("Finished: Run a mile without stopping. +40 XP") and the next node to choose from.
3. **Effort areas look different on purpose.** No XP, points, numbers that grade, percentages or progress bars there. Effort is said in words: "5 of the last 7 days", "Started 12 days ago". See [game-rules.md](game-rules.md) invariant 1.
4. **Nothing goes down on screen.** No red, no "missed", no broken-streak language, no counters that reset. A gap simply isn't mentioned.
5. **Thumb-sized.** Tap targets at least 44px. The main actions sit in the bottom half of the screen.
6. **Plain words.** Rob's writing rules: short, specific, no em dashes. Sentence case. No emoji in headings.

## Banned words

- On any screen: streak, missed, failed, behind, overdue, penalty.
- In an `effort` or `undecided` area: XP, points, score, grade, rank, percent, level-up.

## States every screen handles

Empty (first run, nothing added yet: say what to do next), the 3-active cap reached, long titles (wrap, never overflow), and an error from the server (one plain sentence, and the tap can be retried; a page that fails to load shows a "Try again" link, because the home-screen app has no reload button).

## Level states

A level's state always shows as its word: Locked, Available, Active, Shelved or Done. The word sits in a small pill whose shape changes with the state: filled for Active, outlined in the accent colour for Available, dashed for Shelved, a faint outline for Done, and no outline for Locked. Colour may add to the word, never replace it. No state is red or struck through (principle 4). A level's target is labelled "Target:", so it never reads as progress.

## Forms

- Every control has a visible label. Optional fields say "(optional)".
- Errors come from the server, next to the field, in the normal text colour. A page with errors opens with one sentence linking to the first. The form has `novalidate`, so there are no browser pop-ups.
- Enter saves: the save button is the form's first submit button.
- Every page links home: the app has no back button.
- Numbers use a text field with `inputmode="numeric"`, so the iPhone shows the number pad and the server does the checking.
- **Reading:** "from an area" means from the area's page, `/areas/<slug>`, which lists its branches and ends with an "Add a branch" button (B-152). Until B-150 replaces the home screen, an area's name on `/` still links straight to its add-branch form.

## Look

System font stack. One accent colour. Light and dark follow the phone's setting (`prefers-color-scheme`). Safe-area padding for the iPhone notch and home bar (`env(safe-area-inset-*)`), and `viewport-fit=cover`. Error pages use the same layout as every other page. Status bar style is `default`, with `theme-color` set for light and dark.
