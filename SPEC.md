# Game of Life: design for Season 1

A personal app that turns daily life into a game. Each area of life is a skill tree. You level up by finishing small, clear challenges. An AI game master runs a weekly review, and the app pulls in as much as it can automatically, so you almost never log by hand.

Decided in a design session on December 8, 2026. Season 1 runs January 1 to March 31, 2027.

## Why build it instead of using an existing app

Many "life RPG" apps exist: Habitica, ulives, LifeUp, Gamified Lives, LifeMax and several AI quest-giver apps. They all make you log activity by hand, their life areas are generic, and their AI knows only what a questionnaire told it. Hand logging is exactly why habit tracking in Notion didn't last.

A custom build is worth it only if it does two things:

1. It pulls from data you already produce.
2. It doesn't let building the game replace playing it.

The rules below protect both.

## Life areas

Twelve areas, each its own skill tree.

| Full game | Effort only | Either way |
|---|---|---|
| Work | Faith and spirituality | Hobbies |
| Money | Marriage | Mental and emotional health |
| Home | Children | |
| Physical health | Relationships | |
| | Service and giving | |
| | Adventure | |

Full-game areas get points, levels and progress. Effort-only areas count what you put in and never grade what you get out (design rule 2). The "either way" areas wait on the answers to the two questions below.

Boundaries, so every node has exactly one home:

- **Marriage:** time and attention with your spouse.
- **Children:** time with your kids, teaching them, guiding them.
- **Relationships:** friends, extended family, neighbors, and mentors you learn from.
- **Faith vs. Service and giving:** Faith is inward: prayer, scripture, worship, study. Service and giving is outward: volunteering, generosity, mentoring others, even when it happens through church.
- **Money vs. Service and giving:** all giving lives in Service and giving. Money covers earning, saving, spending and debt.
- **Money vs. Home:** Home covers the house, upkeep, projects and the things you own. Money covers only finances.
- **Hobbies vs. Adventure:** Hobbies are things you practice and get better at over time. Adventure is firsts: new places, new experiences, things you've never done. If you'd do it every week, it's a hobby.
- **Mental and emotional health vs. Faith:** rest, stress, counseling and moods go in Mental and emotional health. Prayer and worship go in Faith.

Still to answer, in the notebook: What makes me feel truly alive? When am I most free? The answers shape the trees and decide which activities are protected from points.

## Design rules

1. **Never type what can be captured automatically.** Anything manual takes under 5 seconds.
2. **Count what you put in, never grade what you get out.**
   - Things you want done but don't enjoy, like a workout on a low day, the monthly budget or a hard conversation, get the full game: points, levels, progress.
   - Things you love or hold sacred are never scored. That means the effort-only areas above and whatever makes you feel most alive. Their nodes count effort only: making room for them, reading, asking questions, having conversations. Rewards can undermine motivation for things you already love (Lepper, Greene & Nisbett, 1973).
3. **Progress never goes down.** No daily streaks. Targets are rolling, like "5 of the last 7 days." XP and levels are never lost.
4. **Coming back is rewarded.** After a gap, the first quest is tiny and worth double XP.
5. **Data never earns XP by itself.** Automatic data only checks off progress on active nodes, so data-rich areas like work and fitness can't drown out faith and relationships.
6. **Habits graduate.** Once a habit is automatic, it moves to a Mastered list and stops earning XP.
7. **No new features during a season.** Bug fixes only. Ideas go on the patch-notes list and ship between seasons.

## Skill trees

- Each life area is a skill tree.
- A node is one level: a challenge small enough not to overwhelm, with a clear finish line. Example, Physical Health, Running branch: walk 20 minutes 3 times a week for 2 weeks, then run a mile without stopping, then run a 5K.
- Finishing a node unlocks the next ones. You choose which node to take on next.
- At most 3 active nodes at a time. Starting a fourth means finishing or shelving one.
- Bigger nodes carry a real-world reward chosen in advance, like new running shoes for the 5K.
- Character level is total XP across all trees. It never goes down.
- Effort-only nodes count what you put in. Examples:
  - Faith: "Finish a book on a question you've been carrying, and write one notebook page on what changed your mind."
  - Marriage: "Kept a weekly date night for a whole season."
  - Children: "One-on-one time with each kid every week for a month."
  - Relationships: "Ask a family member about something you've never asked them."
  - Service and giving: "Served at the same place once a month for a whole season."
  - Adventure: "Planned and took a trip somewhere you've never been."

## Goals become branches

You can give yourself a goal in any area, at any time, and the AI game master builds a branch to reach it.

1. **You name the goal and its area.** For example, "Run a half marathon" in Physical health.
2. **The AI asks a few questions:** where you are now, whether there's a deadline, and what's gotten in the way before.
3. **The AI proposes a branch.** The goal is the last level. Each level before it is a step of one to four weeks with a clear finish line. Level 1 is almost too easy, so the first win comes within a week. Example: run 3 times a week for 2 weeks, then a 5K without stopping, then a 10K, then 10 miles, then the race.
4. **You edit and approve,** then pick a real-world reward for finishing the branch.
5. **The branch waits for a slot.** Adding a goal never gets around the 3-active-node cap. Level 1 becomes active when a slot opens, or when you shelve something to make room.

Rules for goal branches:

- **In effort-only areas, the goal names the branch and the levels are efforts.** "Be closer to God" can be a branch's name, but no level can be "feel closer to God." The levels are things like "ten minutes of morning prayer, 5 of 7 days, for two weeks," then "finish a 30-day reading plan," then "join a small group for a season."
- **Vague goals get sharpened first.** If a goal has no clear finish line, the AI asks what reaching it would look like before it drafts anything.
- **Branches adjust.** If a level stalls for two weeks, the Sunday review offers to split it into smaller steps. If a level turns out too easy, it offers to skip ahead.
- **Deadlines are optional.** With a deadline, the AI sizes the levels to fit, and says plainly if the deadline isn't realistic from where you're starting.
- **Long goals span seasons.** Finished levels stay finished. At each new season you re-choose your 3 active nodes, and a half-done branch picks up where it left off.

## AI game master

The AI does the busywork; the player decides.

- **Builds branches from goals.** The player names a goal; the AI asks a few questions and proposes the levels. The player edits and approves. See "Goals become branches."
- **Runs the Sunday review.** It's a short conversation. The player brings what matters from the week's notebook pages. The AI awards XP for chores and effort, flags stalled nodes, and suggests the next node when one finishes.
- **Feeds growth nodes.** It suggests the next book for a branch, or questions worth asking a mentor or family member.
- **Stays out of the daily loop.** It never picks goals and never grades sacred areas.

## How activity gets in

| Bin | What | How |
|---|---|---|
| Automatic | Workouts, sleep, calendar time, arrivals, money | Data sources, below |
| One tap | Yes/no things with no digital trace: prayed, wrote today, called a friend | Home-screen Shortcut or Action Button, under 5 seconds |
| Weekly review | Mental and emotional state, what felt alive, how relationships are going | Sunday conversation with the AI |

The paper notebook is a habit the game tracks ("wrote today" is one tap), not a data source. Pages are never photographed or read by the AI.

## Data sources, in build priority

Anything not working by December 31 waits for the April patch. January 1 doesn't move.

1. **Google Calendar, personal and work.** Protected time, church, plans with people, focus blocks. Easy.
2. **Strava.** Workouts, pushed by webhook. Easy.
3. **Apple Health, through a daily iOS Shortcut.** Sleep, steps, workouts, mindful minutes, weight. Medium. Health data can't be read while the phone is locked, so the trigger needs testing.
4. **Location arrivals, through Shortcuts.** Gym, church, a friend's place. Easy.
5. **Money, if time allows.** YNAB's personal API key, or SimpleFIN Bridge (about $15 a year) for read-only bank data.
6. **Work data (Linear, GitHub), later.** Held until rule 5 has proven itself.

Not available: calls and texts, Kindle, Goodreads, Apple Books, Screen Time, and most Bible-reading apps. These stay one-tap or go to the weekly review.

## Platform for Season 1

- A web app saved to the iPhone home screen.
- iOS Shortcuts for one-tap check-ins, Apple Health data and location arrivals.
- Claude, through the API, for drafting trees and running the Sunday review.
- A native iPhone app, with widgets and direct Health access, is the April upgrade if Season 1 passes the week-8 test.

## Season 1 plan

- **Build window:** December 2026.
- **Build order:**
  1. Core loop: nodes, one-tap check-ins, XP, character level, simple tree view.
  2. Goal-to-branch and the Sunday review.
  3. Data sources, in the priority order above.
- **Before January 1:** answer the two questions. Set one goal for each area you care about this year, and skip any area you're not ready for. The AI builds a branch for each goal. Then pick 3 starting nodes and the rewards for finishing their branches. Trees grow as you add goals.
- **Season 1:** January 1 to March 31, 2027. First Sunday review: January 3.
- **Week-8 test, late February:** still checking in most days in most weeks, and still doing the Sunday review? If yes, go bigger at the April patch. If no, find out why before writing more code.
- **Left out of Season 1:**
  - Automated rewards. Keep them on paper.
  - Comeback bonuses and season resets. The AI applies them by hand in the Sunday review.
  - Polish.

## Open questions

- Answers to "most alive" and "most free." They also decide whether Hobbies and Mental and emotional health are full game or effort only.
- Which watch or ring, if any. An Apple Watch feeds Apple Health; others may need their own API.
- Which bank or budget app, and whether Strava is in use.
- Hosting and tech stack.
- XP values per node and how levels scale.
- Is this single-player, or could family join later?
