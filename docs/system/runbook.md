# Runbook: what Rob runs by hand

<!-- Owner: Human Advocate persona. Every step is exact: commands, clicks, and what Rob should see. -->

## Testing the night's work

```
cd /Users/rk-work/orca/workspaces/game-of-life/night
git fetch && git switch <night branch from the report>
pnpm install
pnpm db:migrate:local
pnpm dev
```

Open http://localhost:8787. To try it on the iPhone over the home network, see the issue's "How to test it" comment.

## Deploy

Written by the deploy issue. Until then: nothing is deployed.

## iOS Shortcuts

Written by the check-in issue: how to build a one-tap check-in Shortcut and put it on the home screen or the Action Button.
