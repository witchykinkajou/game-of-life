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

One Shortcut per tracker. It sends the tracker's Shortcut code: the tracker's words in lowercase with hyphens, so "Walked 20 minutes" is `walked-20-minutes`. A branch's page shows each level's Shortcut code (you land there right after Save). Capitals and spaces still match, so `Walked 20 minutes` works too.

Nothing is deployed until B-153 and B-154. Until then a Shortcut reaches the app only while the Mac runs `pnpm dev --ip 0.0.0.0` and the iPhone is on the same Wi-Fi (§ On the iPhone). The Mac's address can change. After B-154 you change each Shortcut's URL to the deployed address, once. B-153 adds a header with a token: leave Headers empty until then.

1. Open Shortcuts and tap +.
2. Search the actions for Get Contents of URL and tap it. Tap URL and type `http://<the Mac's address>:8787/api/checkins`.
3. Tap the arrow beside it. Method: POST. Request Body: JSON. Tap Add new field, then Text. Key: `tracker`. Value: the Shortcut code, e.g. `walked-20-minutes`.
4. Search the actions for Show Notification and add it. Delete its text and choose Contents of URL from the bar above the keyboard.
5. Tap the name at the top, then Rename, and call it what you'll tap, e.g. Walked. Tap Done.
6. Tap the Shortcut once. If iOS asks to let it connect to that address or find devices on your local network, tap Always Allow or Allow. You see "Walked 20 minutes: checked in for today." (or "already in for today."), and the app's home screen shows it in. If no active node counts that tracker, the reply says so: the check-in is kept but moves nothing.
7. Home screen: in Shortcuts, touch and hold the Shortcut, tap Share, then Add to Home Screen, then Add.
8. Action Button: Settings, Action Button, swipe to Shortcut, tap Choose a Shortcut, pick it. It holds one Shortcut.

If the notification says "No tracker with that code", check the Value in step 3 against the tracker's words.
