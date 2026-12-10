# Game rules

<!-- Owner: Game Designer persona. SPEC.md outranks this file. This file turns SPEC.md's design rules into rules code can be tested against, and records the reading the night shift uses where SPEC.md is still open. Each "Reading" line is a choice Rob can overrule. -->

## Words

- **Area:** one of SPEC.md's twelve life areas. Each has a **mode**: `full`, `effort` or `undecided`.
- **Branch:** a path toward one goal inside one area. An ordered list of nodes. The last node is the goal. May carry a reward (text only) and a deadline.
- **Node:** one level of a branch. A title, a finish line in plain words, an optional target, an optional reward (text only), and XP if its area is `full`.
- **Tracker:** a yes/no thing that can be checked in: "Prayed", "Wrote today", "Walked 20 minutes". Later, data sources check trackers in too.
- **Check-in:** one tracker on one local date.
- **Target:** what a node counts: a tracker, a count and a kind. `rolling`: at least N check-ins in the last W days (W at most 28). `total`: at least N check-ins since the node was started.
- **XP event:** one award of XP, with an amount, a reason and a time. Total XP is the sum of all XP events.
- **Character level:** a function of total XP.

## Areas and modes

| Mode | Areas |
|---|---|
| `full` | Work, Money, Home, Physical health |
| `effort` | Faith and spirituality, Marriage, Children, Relationships, Service and giving, Adventure |
| `undecided` | Hobbies, Mental and emotional health |

**Reading:** `undecided` behaves exactly like `effort` until Rob answers SPEC.md's two open questions and sets the mode. Never scoring something that might be sacred is the safe side.

## Invariants (each one has a test)

1. **Effort areas are never scored.** A node in an `effort` or `undecided` area has no XP, earns no XP event, and its screens show no XP, points, score, grade, rank, percentage or progress bar. They show effort counts in plain words: "5 of the last 7 days", "Started 12 days ago". (SPEC rule 2)
2. **XP never goes down.** XP events are append-only: every amount is greater than zero, and no code path updates or deletes one. Character level is computed from total XP, so it can't drop either. (SPEC rule 3)
3. **No streaks.** No consecutive-day counter in the data, the code or the UI. Targets are rolling windows or totals. Missing a day never resets anything. (SPEC rule 3)
4. **Data never earns XP by itself.** A check-in, from a tap or from a data source, only moves a target forward. XP comes only from finishing a node (and later, from the Sunday review). (SPEC rule 5)
5. **At most 3 active nodes.** Starting a fourth is refused with a message that says to finish or shelve one first. Adding a branch never gets around the cap: its first node becomes `available`, not `active`. (SPEC § Skill trees, § Goals become branches)
6. **One check-in per tracker per day.** A second tap the same day changes nothing and says it's already in. A check-in can be removed the same day (a mis-tap), never after.
7. **Anything manual takes under 5 seconds.** A check-in is one tap from the home screen or one Shortcut run, with no form. (SPEC rule 1)

## Node states

`locked` → `available` → `active` → `done`, and `active` → `shelved` → `active`.

- A new branch's first node is `available`. The rest are `locked`.
- Finishing node N makes node N+1 `available`. Rob chooses what to start. Nothing starts by itself.
- `done` is final. A done node is never reopened, and its XP stays.
- Shelving keeps everything the node counted. Starting it again picks up where it left off.
- **Reading:** in the core loop, a node is finished only by Rob's tap. A met target shows as met ("Target reached"), and Rob taps Finish. Nothing finishes a node by itself.

## Writing good nodes

These are guidelines, not invariants. No test can check them. They apply to every node, whether Rob writes it, the AI drafts it from a goal, or the Sunday review suggests it. Source: the "a good skill has a verb" rule of thumb from [Keys to meaningful skill trees](https://gdkeys.com/keys-to-meaningful-skill-trees/).

**The verb test:** finishing a node should leave Rob able to do something new. Before a node goes into a branch, ask: what new verb does finishing it give Rob?

| Kind | What it does | Example |
|---|---|---|
| Weak | Makes a number bigger and nothing else | "Walk 25 minutes instead of 20" |
| OK | Turns something into a regular habit | "Walk 20 minutes, 3 of the last 7 days, for 2 weeks" |
| Strong | Leaves a new ability or a new kind of action behind | "Run a 5K without stopping", "Cook a family dinner without a recipe" |

- **Every branch needs at least one strong node, and its goal node should be strong.** A branch made only of bigger numbers is a habit tracker, not a tree.
- **Weak and OK nodes are bridges.** They're fine between strong nodes, and as the almost-too-easy level 1 that SPEC.md asks for. They shouldn't come one after another for a whole branch.
- **Effort areas pass the test with an effort verb, never an outcome.** "Host friends for dinner", "Ask Dad about his first job" and "Lead one small-group discussion" pass. "Feel more connected" fails twice: it has no verb, and it grades an outcome (invariant 1).
- **Nothing basic is locked behind a node.** Check-ins, trackers and shelving work from day one. Nodes add things to do. They never give back something the app held back.
- **Shelving stays free.** Unlike the article's paid respec, changing course costs nothing and keeps everything counted (SPEC rules 3 and 4).

When the AI drafts a branch, it names each level's verb in one line so Rob can see the test was applied. Any level that fails gets flagged, not silently kept.

## XP and levels

All numbers live in one file, `src/game/config.ts`, and nowhere else.

**Placeholders until Rob decides** (SPEC.md open question "XP values per node and how levels scale"):

- Node XP is set per node when it's written. Suggested sizes: a one-week step 20, a two-week step 40, a four-week step 80, a branch's goal node 150.
- Character level L is reached at `50 × L × (L − 1)` total XP: level 2 at 100, level 3 at 300, level 4 at 600, level 5 at 1000. Everyone starts at level 1.

**Reading:** finishing an `effort` node adds no XP to the character level. Rob decides otherwise in the XP Decide issue.

## Not in the core loop

Mastered habits (rule 6), comeback double XP (rule 4, applied by hand in the Sunday review in Season 1), season resets, automated rewards, goal-to-branch and the Sunday review, every data source. Each comes in its own issue, or after Season 1.
