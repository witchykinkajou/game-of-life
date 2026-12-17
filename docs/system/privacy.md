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

## Apple Health and arrivals (B-163)

- Apple Health figures (steps, sleep, exercise and mindful minutes) stay on the iPhone. The Shortcut reads them, compares each with a threshold set in the Shortcut itself, and sends only a yes: a tracker code, a day (today or yesterday) and the source `health`. No number reaches the app or the database.
- An arrival automation sends only the tracker code and the source `location`. No place name, address or coordinates are sent or stored. The place lives only in the iPhone's automation.
- Thresholds and places are never in the repo, Linear or the app. Runbook examples are made up.

## Later

When the other data sources (Strava, Google Calendar) and the Claude API arrive, this file gains a section per source: what's stored, what's sent to Claude, and for how long. Nothing from an effort area is sent to a model unless Rob brings it to the Sunday review himself.
