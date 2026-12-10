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

`pnpm db:migrate:local` lists the new migrations and asks to continue: press Enter. With nothing new it says `No migrations to apply!`.

Local data lives in `.wrangler/state` and survives restarts. Branches can't be edited or deleted in the app yet, and Finish can't be undone (its XP stays). To start over, stop `pnpm dev`, then run `rm -rf .wrangler/state && pnpm db:migrate:local`.

To read every test name for one part of the app: `pnpm test test/game --reporter=verbose` (use the folder the issue names). Plain `pnpm test` lists only file names when more than one file runs.

Open http://localhost:8787. To add a branch, tap All areas at the top right, then an area. (When B-152 lands, this link is Tree.) The first `pnpm install` also downloads Playwright's Chromium (a few minutes, once). `scripts/check.sh` ends with `== gate passed`.

### On the iPhone

Mac and iPhone on the same Wi-Fi.

```
pnpm dev --ip 0.0.0.0
ipconfig getifaddr en0     # the Mac's address, e.g. 192.168.1.20
```

On the iPhone, open Safari at `http://<that address>:8787`. If macOS asks whether workerd may accept incoming connections, click Allow. Tap Share, Add to Home Screen, Add. Open the new icon: the app fills the screen with no Safari address bar.

## Deploy

Written by the deploy issue. Until then: nothing is deployed.

## iOS Shortcuts

Written by the check-in issue: how to build a one-tap check-in Shortcut and put it on the home screen or the Action Button.
