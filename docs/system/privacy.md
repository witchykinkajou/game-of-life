# Privacy and access

<!-- Owner: Privacy persona. -->

The app holds the most personal data Rob has: faith, marriage, children, health and money. The GitHub repo is **public**. Both facts drive every rule here.

## Where real data may live

- **Only in the live D1 database** on Rob's Cloudflare account, and in Rob's own browser.
- **Never** in the repo (code, seeds, fixtures, tests, screenshots, docs), in commit messages, in PR titles or bodies, in Linear issues, comments or project updates, or in logs.
- Fixtures, seeds and screenshots use invented, plain examples: "Read a book", "Walk 20 minutes", "Call a friend". No real people's names, places, churches, employers, amounts or health figures.
- The night shift never reads the live database and never runs a `--remote` Wrangler command.

## Access

- Every page and route needs a signed-in session, except `/sign-in`. `/api/*` (the Shortcut) needs `Authorization: Bearer <SHORTCUT_TOKEN>` instead: a session cookie alone gets 401, and pages ignore the token. Signed out, pages (unknown paths too) get a 303 to `/sign-in`; the API gets 401. If `APP_PASSPHRASE`, `SHORTCUT_TOKEN` or `SESSION_SECRET` is missing or empty, every route, `/sign-in` included, returns 503 without naming which. Fails closed.
- The three are Worker secrets: `wrangler secret put` for the deployed app, `.dev.vars` (copied from the made-up `.dev.vars.example`) on the Mac. Real values never go in `.dev.vars`, the repo, Linear, a URL or a command line. The passphrase and the token are compared with `sameSecret` (SHA-256 of both, then `timingSafeEqual`) and the cookie signature with `crypto.subtle.verify`: never `===` on a secret. Never log or echo them: a wrong passphrase gets one sentence and an empty field.
- The Cloudflare API token for deploys (Workers and D1 Edit, so it can read the live database) lives only in the Passwords app. There is no `wrangler login`. For each deploy session, Rob pastes it with `read -rs` into an unexported shell variable, and the `cf` function hands it, with the account id, to one command at a time. It never goes in the macOS login keychain (`security add-generic-password` lets any process running as Rob read it with no prompt, the night shift included), in a file, in `.dev.vars`, in an export or on a command line.
- The session cookie `session` holds `v1.<issued>.<HMAC-SHA-256 with SESSION_SECRET>`. It is `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, one year. There is no session table, so sign-out clears this device only. Lost a device: change `SESSION_SECRET` (signs every device out) and `SHORTCUT_TOKEN` (then update each Shortcut).
- One exception to `Secure`: plain http to localhost, 127/8, ::1, 10/8, 172.16/12 or 192.168/16 (exact address, not a lookalike name), where only `wrangler dev` runs, so Safari keeps the cookie on the iPhone over Wi-Fi. Every other host gets `Secure`, even over http. The deployed app and its Shortcuts use `https://` only.
- `/sign-in` has no rate limit yet (TODO.md), so the passphrase is four or more random words used nowhere else.
- Changing state needs a POST. No state change on a GET.
- URLs carry ids, never text Rob typed (titles, labels, or slugs made from them). A path can end up outside the database (Cloudflare's traffic analytics, browser history), and the log switches in `wrangler.jsonc` don't cover that. Text goes in a form or JSON body.
- Files in `public/` are served without sign-in, because Workers static assets answer before the Worker runs. So `public/` holds only CSS, icons, the manifest and the check-in script (`checkins.js`), never data: the script reads only the page it runs on.

## Logs

`console.log` of request bodies, check-in contents or node titles is not allowed in shipped code. Errors log the method, the route pattern (`routePath(c)` from `hono/route`) and the error name only. Never the full URL, query string, error message or stack. Sign-in, sign-out and the token check log nothing. Workers Logs keeps console output only: invocation logs and traces stay off in `wrangler.jsonc`, because they record URLs, IPs, location and SQL.

## Claude API

The game master (B-157) drafts a branch from a goal. Only `POST /areas/:slug/goals` calls Claude, once per tap of "Draft the branch" (twice when the first draft doesn't pass the form's checks), and only when Rob taps it.

- **What is sent:** the area's name and mode, today's date, the goal, the three answers on the goal page (where Rob is now, a deadline, what's gotten in the way), the sharpening question and Rob's answer when there was one, and, in a full-game area only, the names of the area's existing branches. Nothing else: no levels, trackers, check-ins, XP or other areas.
- **Effort and undecided areas:** only what Rob types on the goal page goes. No branch names or anything else stored in the area is added (privacy rule: effort-area text goes to a model only when Rob types it himself).
- **What is stored:** nothing by the app beyond the branch Rob saves with the add-branch form. The draft lives only in the page Rob is looking at. The goal and the answers are never logged: a failed call logs `game master failed`, the error's name and its HTTP status only.
- **The key:** `ANTHROPIC_API_KEY`, a Worker secret, handled like the other secrets (`wrangler secret put`, `.dev.vars` locally, never in the repo, Linear, a URL or a log). Anthropic keeps API requests under its own retention policy; check it in the Claude Console before Season 1.
- **Tests never call Claude:** vitest and the e2e server set `GAME_MASTER=fake` and get canned drafts of invented, plain goals.

## Later

When data sources (Strava, Google Calendar, Apple Health) arrive, this file gains a section per source: what's stored, what's sent to Claude, and for how long. Nothing from an effort area is sent to a model unless Rob brings it to the Sunday review himself.
