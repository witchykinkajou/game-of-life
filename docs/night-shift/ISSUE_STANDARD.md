# ISSUE_STANDARD.md: how a Linear issue is written

<!-- kit-version: 1.0.0. Kit-owned. The team, project and Rob-review kinds come from PROJECT.md. -->

Specs are Linear issues in the team and project [PROJECT.md](PROJECT.md) § Tracker names. This is how Rob writes them, and how an agent writes one when it has to.

## Labels: exactly one from each group

- **type** (the autonomy declaration): `Build` (code, agent), `Write` (docs, skills, copy, cards: agent drafts, Rob edits), `Fix` (bug, agent), `Do` (only Rob can: accounts, people, consoles, money), `Decide` (a documented decision, Rob)
- **triage:** `ready-for-agent` (meets the bar below), `ready-for-human` (Rob's queue: keep it short), `needs-info`, `needs-triage`, `parked` (off the plan for now), `wontfix`
- plus area labels as useful

## Status

`Backlog` is a draft, and the night shift ignores it. `Todo` + `ready-for-agent` means it may go tonight. `In Progress` means someone is on it. `In Review` means the agent is done and Rob is testing. `Done` means Rob tested and approved it.

## Definition of ready (agent issues)

Ready means someone who has never spoken to Rob could finish it overnight with only the repo and this issue:

- the outcome is observable (a test, a screen, a command's output, a file Rob can read)
- the scope is one night or less (split it otherwise)
- the docs it relies on are linked
- blockers are set as Linear `blockedBy` relations
- what Rob will review is stated, using PROJECT.md § Review kinds, or `none`

## Agent template (Build / Write / Fix)

```
## Goal
What exists afterwards, in one paragraph. Lead with what Rob can do.

## Why
The plan doc's reason, with a section link.

## Already built
What this builds on (issue ids). "Nothing" is fine.

## Outcomes
- [ ] Observable, testable outcomes

## Constraints
What must hold: plan docs, PROJECT.md hard rules, "not doing" items.

## Test plan
The minimum checks. The night shift adds more.

## Rob reviews
UI (which states) / Structure (what to show) / Content (what to read) / none.
"Needs XX-N approved" here means XX-N must be Done, not just In Review.

## How Rob tests it
The manual test he'll run. The night shift expands it in its wrap-up comment.

## Out of scope
What not to do, even if it's tempting.
```

## Rob template (Do / Decide)

```
## What Rob needs to do
## Why an agent can't
## Exact steps
## How long
## What unblocks when this is done
## Acceptance
```
