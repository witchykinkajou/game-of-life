# Privacy and access

<!-- Owner: Privacy persona. -->

The app holds the most personal data Rob has: faith, marriage, children, health and money. The GitHub repo is **public**. Both facts drive every rule here.

## Where real data may live

- **Only in the live D1 database** on Rob's Cloudflare account, and in Rob's own browser.
- **Never** in the repo (code, seeds, fixtures, tests, screenshots, docs), in commit messages, in PR titles or bodies, in Linear issues, comments or project updates, or in logs.
- Fixtures, seeds and screenshots use invented, plain examples: "Read a book", "Walk 20 minutes", "Call a friend". No real people's names, places, churches, employers, amounts or health figures.
- The night shift never reads the live database and never runs a `--remote` Wrangler command.

## Access (once the sign-in issue lands)

Until the sign-in issue lands, every route is open, including the POSTs that store branches, goals and trackers, the POSTs that start, shelve and finish nodes (finishing writes an XP event that can never be changed or deleted), and the check-in POSTs (`/checkins/:id`, its undo, and the Shortcut's `POST /api/checkins`), so the app is not deployed before then.

- Every page and every API route needs a signed-in session or, for the Shortcut endpoints only, the Shortcut token. Unauthenticated requests get 401 (API) or the sign-in page (pages). Fails closed.
- The sign-in passphrase and the Shortcut token are Worker secrets. Compare them in constant time. Never log them, echo them or put them in a URL.
- The session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, signed, and long-lived (the app lives on the home screen).
- Changing state needs a POST. No state change on a GET.
- URLs carry ids, never text Rob typed (titles, labels, or slugs made from them). A path can end up outside the database (Cloudflare's traffic analytics, browser history), and the log switches in `wrangler.jsonc` don't cover that. Text goes in a form or JSON body.
- Files in `public/` are served without sign-in, because Workers static assets answer before the Worker runs. So `public/` holds only CSS, icons, the manifest and the check-in script (`checkins.js`), never data: the script reads only the page it runs on.

## Logs

`console.log` of request bodies, check-in contents or node titles is not allowed in shipped code. Errors log the method, the route pattern (`routePath(c)` from `hono/route`) and the error name only. Never the full URL, query string, error message or stack. Workers Logs keeps console output only: invocation logs and traces stay off in `wrangler.jsonc`, because they record URLs, IPs, location and SQL.

## Later

When data sources (Strava, Google Calendar, Apple Health) and the Claude API arrive, this file gains a section per source: what's stored, what's sent to Claude, and for how long. Nothing from an effort area is sent to a model unless Rob brings it to the Sunday review himself.
