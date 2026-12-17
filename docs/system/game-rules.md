# Game rules

<!-- Owner: Game Designer persona. SPEC.md outranks this file. This file turns SPEC.md's design rules into rules code can be tested against, and records the reading the night shift uses where SPEC.md is still open. Each "Reading" line is a choice Rob can overrule. -->

## Words

- **Area:** one of SPEC.md's twelve life areas. Each has a **mode**: `full`, `effort` or `undecided`.
- **Branch:** a path toward one goal inside one area. An ordered list of nodes. The last node is the goal. May carry the goal in words, a reward (text only) and a deadline. **Reading:** the goal in words is optional. Left blank, the branch name is the goal (in effort areas the goal names the branch, SPEC.md § Goals become branches).
- **Node:** one level of a branch. A title, a finish line in plain words, an optional target, an optional reward (text only), and XP if its area is `full`.
- **Tracker:** a yes/no thing that can be checked in: "Prayed", "Wrote today", "Walked 20 minutes". Later, data sources check trackers in too. Trackers belong to no area: any node can count any tracker. **Reading:** a tracker is known by its slug, made from its label (lowercase letters and digits, hyphens between words), so "Walked 20 minutes" and "walked 20 minutes" are one tracker, labelled as first typed. A label with no letters or digits is refused.
- **Check-in:** one tracker on one local date. **Reading:** a tap in the app or a Shortcut run (`POST /api/checkins`) records today's local date for any tracker that exists, even one no active node counts right now, so a Shortcut keeps working after its node is shelved. It still counts only on days its node was active (Node states), and the Shortcut's reply says when no active node counts it. A check-in never creates a tracker. (B-151)
- **Target:** what a node counts: a tracker, a count and a kind. `rolling`: at least N check-ins in the last W days (W at most 28, N at most W). `total`: at least N check-ins since the node was started. **Reading:** a target is all or nothing: a tracker, a count and a kind (and a window if `rolling`), or none of them. A node with no target has only its finish line.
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

**Reading:** Undo removes the check-in for today's local date, whatever made it, and nothing older. With nothing in today, it changes nothing and says "Nothing to undo today." Undo never touches an XP event: a node already finished stays done and keeps its XP (invariant 2). (B-151)

**Reading:** the tree shows each area's branch count in every area, effort ones included. A count of branches is a plain number, not a grade. In `effort` and `undecided` areas, nothing shows levels done out of levels ("2 of 4 levels"). That is a progress bar in words (invariant 1).

**Reading:** a level's target always shows with its label, "Target: Sat quietly, 5 of the last 7 days", so it can't be read as effort already counted. Counted effort comes with check-ins. Its wording must never match a target's.

## Node states

`locked` → `available` → `active` → `done`, and `active` → `shelved` → `active`.

- A new branch's first node is `available`. The rest are `locked`.
- Finishing node N makes node N+1 `available`. Rob chooses what to start. Nothing starts by itself.
- `done` is final. A done node is never reopened, and its XP stays.
- Shelving keeps everything the node counted. Starting it again picks up where it left off.
- **Reading:** a target counts only check-ins on days its node was active, from each start through the day it was shelved, both days included. Check-ins from before the first start or while it was shelved don't count, for `rolling` or `total`. (SPEC rule 5: data only checks off progress on active nodes.) So a level that shares a tracker with the level before it starts from 0.
- **Reading:** in the core loop, a node is finished only by Rob's tap. A met target shows as met ("Target reached"), and Rob taps Finish. Nothing finishes a node by itself.
- **Reading:** a shelved node is listed on the home screen with the available ones, marked "Shelved", with Start. Starting it again is the same move as starting an available node, cap included. (B-150)
- **Reading:** a node with no target says how long ago it was first started ("Started 12 days ago"), shelved days included. Shelving and starting it again never resets the count (invariant 3). (B-150)
- **Reading:** a `total` target never shows past its count: 9 check-ins on a 6-day target show "6 of 6" and "Target reached". A `rolling` target shows the days counted in its window ("4 of the last 7 days"), which can be past its count. (B-150)
- **Reading:** Finish asks first. Finish on the home screen opens a finish step (`GET /nodes/:id/finish`) that names the level, says what finishing gives ("+40 XP" in a full area only), that it can't be undone, and whether the next level opens, with Finish and Not yet. Nothing is saved until its Finish. There is no undo after it: a done level is final and its XP event can't be removed (invariant 2), so the step is the guard against a mis-tap. (Day shift, 2026-12-17)

## Editing a branch

Readings from the day shift on 2026-12-17. Each one keeps an invariant above; Rob can overrule any of them.

- **Started means active, shelved or done** (`isStarted` in `src/game/branches.ts`).
- **A started level keeps its deal.** Its title, finish line and reward can change (a typo fix). Its target and XP can't, and it can't be removed or moved. Changing what it counts mid-way would move its progress, and a done level's XP is already an event (invariant 2).
- **A level nobody has started can change in full** (title, finish line, target, reward, XP in a full area), and can be removed. New levels go after the last one. Levels aren't reordered.
- **States after an edit follow finishing's rule** (`editedStates`): a started level keeps its state; any other level is `available` when it's first or the level before it is done, and `locked` otherwise. An edit never makes a level `active` (invariant 5). So a level added after a branch's finished goal is `available`, and removing an available level 1 opens the new level 1.
- **A branch keeps at least one level.** Its area can't change, because that could turn scored levels into effort ones or back.
- **An edit is guarded.** It saves only if the branch's started levels and their states are what the form was checked against. A start, shelve or finish in between saves nothing and shows the form again with one sentence.
- **A branch can be deleted until one of its levels is done** (`deleteBranch`). Delete asks first. Its levels go, and with them the days any active or shelved level was active. Check-ins and trackers stay: they belong to no branch. A branch with a done level stays, because the done level and its XP event never go away (invariant 2). The refusal names XP only in a full area (invariant 1).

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

All numbers live in one file, `src/game/config.ts` (built in B-148), and nowhere else.

**Placeholders until Rob decides** (SPEC.md open question "XP values per node and how levels scale"):

- Node XP is set per node when it's written. Suggested sizes: a one-week step 20, a two-week step 40, a four-week step 80, a branch's goal node 150.
- Character level L is reached at `50 × L × (L − 1)` total XP: level 2 at 100, level 3 at 300, level 4 at 600, level 5 at 1000. Everyone starts at level 1.

**Reading:** finishing an `effort` node adds no XP to the character level. Rob decides otherwise in the XP Decide issue.

**Reading:** a `full` node with no XP, or 0, gives no XP event rather than a zero event (invariant 2).

**Reading:** a node's card shows "+N XP" only when finishing it would write an XP event (`xpForFinishing`). An effort or undecided node never shows XP, whatever its row holds. The "Finished" line shows XP only in a `full` area (`xpShown`), even for XP earned before an area's mode changed. (B-150)

**In the database too:** `xp_events` refuses an amount of 0 or less, refuses any UPDATE or DELETE (two triggers), and holds one finishing event per node (migration 0003).

The rules above are pure functions in `src/game/` (`nodes.ts`, `targets.ts`, `xp.ts`, `dates.ts`, `checkins.ts`), each invariant tested by name in `test/game/`.

## Not in the core loop

Mastered habits (rule 6), comeback double XP (rule 4, applied by hand in the Sunday review in Season 1), season resets, automated rewards, goal-to-branch and the Sunday review, every data source. Each comes in its own issue, or after Season 1.
