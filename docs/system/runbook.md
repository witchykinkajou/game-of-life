# Runbook: what Rob runs by hand

<!-- Owner: Human Advocate persona. Every step is exact: commands, clicks, and what Rob should see. -->

## Testing the night's work

```
cd /Users/rk-work/orca/workspaces/game-of-life/night
git fetch && git switch <night branch from the report>
pnpm install
pnpm db:migrate:local
cp -n .dev.vars.example .dev.vars
pnpm dev
```

`cp -n` copies the made-up local secrets once and never overwrites them. A `.dev.vars` copied before B-157 lacks `ANTHROPIC_API_KEY`: add that line from `.dev.vars.example` by hand. Open http://localhost:8787: you see Sign in. The passphrase is `local test passphrase`. If a page says "Sign-in isn't set up yet: a secret is missing. runbook.md says how to set them.", then `.dev.vars` is missing: stop `pnpm dev`, run the `cp -n` line, start it again, and tap Try again. Sign out is at the very bottom of the home screen.

A night run built in its own worktree is tested from that folder (the report names it), not from `night`: git won't switch to a branch another worktree has checked out.

`pnpm db:migrate:local` lists the new migrations and asks to continue: press Enter. With nothing new it says `No migrations to apply!`.

Local data lives in `.wrangler/state` and survives restarts. Branches can't be edited or deleted in the app yet, and Finish can't be undone (its XP stays). To start over, stop `pnpm dev`, then run `rm -rf .wrangler/state && pnpm db:migrate:local`.

To see every level state on the tree without playing through them, stop `pnpm dev`, then run the app on a throwaway database of invented example branches (`e2e/fixtures/tree.sql`). Your own local data isn't touched:

```
rm -rf .wrangler/examples
pnpm exec wrangler d1 migrations apply DB --local --persist-to .wrangler/examples
pnpm exec wrangler d1 execute DB --local --persist-to .wrangler/examples --file e2e/fixtures/tree.sql
pnpm exec wrangler dev --persist-to .wrangler/examples
```

The migrations step asks to continue: press Enter. Sign in with the local passphrase and open http://localhost:8787/tree. When done, stop it and `rm -rf .wrangler/examples`. Never load `tree.sql` into the normal dev database: its three active levels are set with SQL, which skips the 3-active cap.

To read every test name for one part of the app: `pnpm test test/game --reporter=verbose` (use the folder the issue names). Plain `pnpm test` lists only file names when more than one file runs.

### Drafting a branch from a goal (B-157)

The made-up key in `.dev.vars` makes "Draft a branch from a goal" say "The game master didn't answer." To try the real game master, put your own key in `.dev.vars` as `ANTHROPIC_API_KEY=...` (from the Claude Console, platform.claude.com, API keys; it lives only in `.dev.vars` and Passwords, never in the repo) and restart `pnpm dev`. Each draft is one Claude call and costs a few cents. The model is `GAME_MASTER_MODEL` in `src/game/config.ts`.

To see every state without a key or a cost, run the app with the fake game master the tests use: `pnpm exec wrangler dev --var GAME_MASTER:fake`. Its goal words: "Be healthier" asks a sharpening question, "Get no answer" shows the error, "Unfit goal" shows the empty hand form, anything else gets a plain made-up draft.

Once signed in, to add a branch, tap Tree at the top right, then an area, then Add a branch. (On an empty home screen, Add a branch opens the area list.) The first `pnpm install` also downloads Playwright's Chromium (a few minutes, once). `scripts/check.sh` ends with `== gate passed`.

### On the iPhone

Mac and iPhone on the same Wi-Fi.

```
ipconfig getifaddr en0
pnpm dev --ip 0.0.0.0
```

The first line prints the Mac's address, e.g. 192.168.1.20. On the iPhone, open Safari at `http://<that address>:8787`. If macOS asks whether workerd may accept incoming connections, click Allow. Tap Share, Add to Home Screen, Add. Open the new icon: the app fills the screen with no Safari address bar. The home-screen app keeps its own sign-in. Sign in there once with `local test passphrase`.

## Deploy

Rob runs this (B-154). The night shift never does. The Cloudflare token, the passphrase and the Shortcut token live only in the Passwords app: never in a file, `.dev.vars`, the Mac's keychain or on a command line.

### Once: the API token

1. Open https://dash.cloudflare.com/?to=/:account/api-tokens and click Create Token.
2. Next to Edit Cloudflare Workers, click Use template. Under Permissions, click Add more and set Account, D1, Edit. Under Account Resources, pick your account. Leave the rest as the template has it.
3. Click Continue to summary, then Create Token. Copy the token: Cloudflare shows it only once. Save it in Passwords as `Cloudflare deploy (Game of Life)`.
4. Your account ID is the 32-character hex in the dashboard's address bar, right after `dash.cloudflare.com/`. Put it in that Passwords entry's notes.

### Once: a deploy checkout outside the vault

```
cd /Users/rk-work/orca/workspaces/game-of-life/night
git fetch && git worktree add --detach /Users/rk-work/orca/workspaces/game-of-life/deploy origin/main
```

This adds a deploy checkout outside the vault, on main as GitHub has it. The night branch isn't touched. Never deploy from the main clone (its `node_modules` and `.wrangler/` would land in the vault) or from a night worktree (it would ship an unmerged branch).

### Each session: set up the terminal

```
cd /Users/rk-work/orca/workspaces/game-of-life/deploy
git fetch && git switch --detach origin/main && pnpm install
read -rs 'CF_TOKEN?Cloudflare token: '
read -r 'CF_ACCOUNT?Cloudflare account ID: '
cf() { CLOUDFLARE_API_TOKEN="$CF_TOKEN" CLOUDFLARE_ACCOUNT_ID="$CF_ACCOUNT" "$@"; }
```

At `Cloudflare token:` paste the token from Passwords and press Enter. Nothing shows as you paste. At `Cloudflare account ID:` paste the ID from the same entry's notes. `cf` hands both to the one command after it. Nothing is exported or saved. Close the Terminal window when you're done.

### Once: the first deploy

1. `cf pnpm exec wrangler d1 create game-of-life --update-config=false`. Wrangler creates the database and prints a snippet. Copy only its `database_id` value and ignore its `binding` line. Then run this, with that value in place of `NEW_ID`:

   `sed -i '' 's/00000000-0000-0000-0000-000000000000/NEW_ID/' wrangler.jsonc`

   `git diff` shows only the `database_id` line. The id isn't a secret: it's useless without the token. Save it to main through a PR:

   ```
   git switch -c chore/d1-id
   git commit -am "chore: live D1 database id"
   git push -u origin chore/d1-id
   gh pr create --fill
   ```

   Merge the PR on GitHub now, before step 2. Then run `git fetch && git switch --detach origin/main`. Check it: `grep database_id wrangler.jsonc` shows the new id, not zeros. Every session starts from origin/main, so an id that isn't merged is lost.
2. `cf pnpm exec wrangler d1 migrations apply DB --remote`. It lists the migrations and asks to continue: press Enter. Each one ends marked done.
3. Choose the passphrase: four or more random words, used nowhere else (sign-in has no rate limit yet). Save it in Passwords first. Then `cf pnpm exec wrangler secret put APP_PASSPHRASE`. It says there's no Worker called "game-of-life" and asks to create one: press Enter. Type the passphrase at the prompt. Nothing shows as you type.
4. `openssl rand -hex 32`. Copy the line it prints: that's the Shortcut token. Save it in Passwords. Then `cf pnpm exec wrangler secret put SHORTCUT_TOKEN` and paste it.
5. `openssl rand -hex 32 | cf pnpm exec wrangler secret put SESSION_SECRET`. You never need this value.
5a. The game master's key (B-157, B-160): make a key in the Claude Console (platform.claude.com, API keys), save it in Passwords, then `cf pnpm exec wrangler secret put ANTHROPIC_API_KEY` and paste it. Deploy refuses without this secret. Without a real key, only "Draft a branch from a goal" stops working, with one sentence.
6. `cf pnpm cf:deploy`. If it asks "Would you like to register a workers.dev subdomain now?", press y. Type a word that isn't your name (it's part of the public address), press Enter, then press Enter again to confirm. It ends by printing `https://game-of-life.<subdomain>.workers.dev`. Save that address in Passwords. Never put it in the repo.
7. On the iPhone, open that address in Safari. You see Sign in. Tap Share, Add to Home Screen, Add. Open the new icon and sign in there with the passphrase: the home-screen app keeps its own sign-in, separate from Safari's. Delete the old icon that points at the Mac. Then change each Shortcut's URL and token (§ iOS Shortcuts).

### Each later deploy (after a PR is merged)

Set up the terminal (above), then:

```
cf pnpm exec wrangler d1 migrations apply DB --remote
cf pnpm cf:deploy
```

Migrations always go first. `No migrations to apply!` is fine. Secrets carry over. The first deploy after B-157 needs `ANTHROPIC_API_KEY` first (step 5a): deploy refuses without it.

### If something's wrong

- "Sign-in isn't set up yet: a secret is missing. runbook.md says how to set them.": `cf pnpm exec wrangler secret list` shows which secrets exist. Put the missing one (step 3, 4 or 5).
- To sign out every device (a lost phone): repeat step 5, then sign in again on each device you still have. Replace the Shortcut token too (step 4), then update every Shortcut.
- To replace the Shortcut token: repeat step 4, then update every Shortcut.

## iOS Shortcuts

One Shortcut per tracker. It sends the tracker's Shortcut code: the tracker's words in lowercase with hyphens, so "Walked 20 minutes" is `walked-20-minutes`. A branch's page shows each level's Shortcut code (you land there right after Save). Capitals and spaces still match, so `Walked 20 minutes` works too.

Nothing is deployed until B-153 and B-154. Until then a Shortcut reaches the app only while the Mac runs `pnpm dev --ip 0.0.0.0` and the iPhone is on the same Wi-Fi (§ On the iPhone). The Mac's address can change. After B-154 you change each Shortcut's URL to the deployed address (`https://`, never `http://`), once. Each Shortcut also sends the Shortcut token in a header. With the Mac's `pnpm dev` the token is `local-shortcut-token`. After B-154 it's the real one, in Passwords.

1. Open Shortcuts and tap +.
2. Search the actions for Get Contents of URL and tap it. Tap URL and type `http://<the Mac's address>:8787/api/checkins`.
3. Tap the arrow beside it. Method: POST. Request Body: JSON. Tap Add new field, then Text. Key: `tracker`. Value: the Shortcut code, e.g. `walked-20-minutes`. Tap Headers, then Add new header. Key: `Authorization`. Value: `Bearer`, one space, then the token, e.g. `Bearer local-shortcut-token`. On the iPhone, copy the real token from the Passwords app.
4. Search the actions for Show Notification and add it. Delete its text and choose Contents of URL from the bar above the keyboard.
5. Tap the name at the top, then Rename, and call it what you'll tap, e.g. Walked. Tap Done.
6. Tap the Shortcut once. If iOS asks to let it connect to that address or find devices on your local network, tap Always Allow or Allow. You see "Walked 20 minutes: checked in for today." (or "already in for today."), and the app's home screen shows it in. If no active node counts that tracker, the reply says so: the check-in is kept but moves nothing.
7. Home screen: in Shortcuts, touch and hold the Shortcut, tap Share, then Add to Home Screen, then Add.
8. Action Button: Settings, Action Button, swipe to Shortcut, tap Choose a Shortcut, pick it. It holds one Shortcut.
9. For the next tracker, touch and hold this Shortcut and tap Duplicate. Change only the Value in step 3 and the name: the header comes with it.

If the notification says "No tracker with that code", check the Value in step 3 against the tracker's words. If it says the token is missing or wrong, check the header: Key `Authorization`, then `Bearer`, one space, and the token. If it says "Sign-in isn't set up yet", see § Deploy, If something's wrong.
