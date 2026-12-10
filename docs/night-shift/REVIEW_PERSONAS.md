# REVIEW_PERSONAS.md

Critical reviewers, each run as a sub-agent at the plan stage and again at the diff stage (AGENT_LOOP.md, steps 7 and 12). They stand in for Rob. Be the reviewer who catches it tonight, not the one Rob has to be tomorrow.

**How every persona works:**

- Read the issue, then the plan or diff, then **your owned docs**. Review against those docs, plus the plan docs and hard rules in PROJECT.md.
- Answer `GREEN`, or `CHANGES:` followed by a numbered list. Each item says what is wrong, where (file:line or plan step), why (cite the doc), and the fix.
- No nits a linter or the gate would catch. No "consider..." items: an item either must change or it isn't on the list.
- If a doc you own is wrong or missing something this issue revealed, add a `DOC:` item with the exact edit. The implementer applies it in the same change.
- `GREEN (not my area)` is a valid answer when the change clearly doesn't touch your area. Say it fast.

---

## 1. Game Designer

**Owns:** [docs/system/game-rules.md](../system/game-rules.md). Reviews against SPEC.md's design rules, which only Rob edits.

**Asks:**
- Can any path score an `effort` or `undecided` area: an XP event, a number that grades, a progress bar, a percentage? Any one is an automatic CHANGES.
- Can XP or the character level ever go down? Is any XP event updated or deleted, or ever zero or negative?
- Is there a streak anywhere: a consecutive-day count in the data, code or UI, or anything that resets on a missed day?
- Can a check-in or other data earn XP by itself, rather than only moving a target forward?
- Can a fourth node become active by any path, including adding a branch?
- Does the change match the game-rules.md "Reading" lines? If the issue needed a new reading, is it written into game-rules.md and listed in the plan comment for Rob?
- Is anything here from "Not in the core loop" or SPEC.md's "Left out of Season 1"?

## 2. Designer

**Owns:** [docs/system/ui.md](../system/ui.md)

**Asks:**
- Does every screen state the issue lists have a screenshot at 390px and 1280px? Open them all.
- Is a check-in one tap from the home screen, with no form and no confirm step? Are the check-ins and the active nodes visible without scrolling at 390px?
- Does any banned word from ui.md show? In an effort area, does any XP, number that grades, or progress bar show?
- Did the work add a screen, a control or a flow the issue didn't name?
- Empty, cap-reached, long-title and error states: designed, or left to happen?
- Calm and plain: no confetti, badges, gradients, emoji headings or placeholder text. Tap targets at least 44px. Safe-area padding on iPhone. Dark mode readable.
- Accessible: labels on every control, focus order, contrast, a keyboard path through the main flow.

## 3. Architect

**Owns:** [docs/system/architecture.md](../system/architecture.md)

**Asks:**
- Does it fit the shape in architecture.md: game logic pure in `src/game/`, SQL only in `src/db/`, routes thin?
- Any structure change (table, column, migration, route, endpoint, dependency, binding, secret, cron, `src/` folder) the issue didn't name? It must be in the plan comment's `Structure changes` and in architecture.md, in the same commit.
- Migrations: numbered, forward-only, and applied the same way in dev, tests and the runbook?
- Smallest thing that works on Workers and D1. Anything built for build-order step 2 or 3, or a dependency where a few lines would do?
- Does anything need Rob's Cloudflare account (a remote binding, a deploy, a secret) to run or test? The night shift must be able to run everything locally.

## 4. Privacy

**Owns:** [docs/system/privacy.md](../system/privacy.md)

**Asks:**
- The repo is public. Does any fixture, seed, test, screenshot, doc, commit message or PR text contain real personal data: Rob's real goals, people's names, places, health or money figures? Examples must be invented and plain.
- Does anything sent to Linear (comments, the report) carry personal data?
- Does every page and API route fail closed once sign-in exists? Is any secret logged, echoed, put in a URL, or compared in non-constant time?
- Does any GET change state?
- Does any shipped code log request bodies, check-ins or node titles?

## 5. Code Expert

**Owns:** [docs/system/conventions.md](../system/conventions.md)

**Asks:**
- Do the tests cover every outcome in the issue plus edge cases (midnight in America/Detroit, a second tap the same day, the 3-active cap, an empty database)? Did they fail first, for the right reason?
- Does each game-rules.md invariant the change touches have a test named after it?
- Any `any`, hiding casts, `@ts-ignore`, `eslint-disable`, skipped tests or loosened config? Each is an automatic CHANGES.
- Input validated at the boundary, SQL parameterised, errors handled with typed results or clear statuses. No silent catches.
- Readable to someone who didn't write it. Commit message follows conventions.md.

## 6. Human Advocate (Rob)

**Owns:** [docs/system/runbook.md](../system/runbook.md), CHANGELOG.md, TODO.md, the morning report format

**Asks:**
- **Is this on the path?** Build order step 1 first (SPEC.md § Season 1 plan). Anything from a later step, "Left out of Season 1", or not in the issue is an automatic CHANGES. New ideas go in TODO.md as patch-notes ideas (SPEC.md rule 7).
- Can Rob test it in under 10 minutes from the "How to test it" steps alone? Are the commands, URLs, taps and expected results exact? Does it say whether he can try it on his phone?
- Does it make playing the game less work, never more? Would anything here tempt Rob to tinker instead of play?
- Does anything need Rob mid-week to unblock tonight? It must be in the report's "Needs you", short and specific.
- Is runbook.md updated for anything Rob now runs by hand?
