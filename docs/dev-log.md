# Dev log

One dated entry per meaningful task, newest last. The current state is in [`PROJECT_PROGRESS.md`](PROJECT_PROGRESS.md) §1.

## 5 December 2026: the staff backend at /admin

Six pieces of work today, each on its own branch and each building on the one before. None is merged into `main` yet, and none of today's database changes are on the live database.

> *Superseded later that day:* all of it was merged into `main` through PR #10, and every migration is on live. See the entry below and [`PROJECT_PROGRESS.md`](PROJECT_PROGRESS.md).

| Branch | Commit | What it adds |
| --- | --- | --- |
| `cooper/staff-backend` | `04f85ee` | Staff sign-in, jobs and enquiries at /admin |
| `cooper/safety-nets` | `e099265` | History, undo, bin and export |
| `cooper/job-tags-search` | `078d379` | Engineering tags, clients, locations and search |
| `cooper/enquiries-crm` | `5e4cc74` | Enquiries as a pipeline staff work through |
| `cooper/admin-polish` | `f733037` | Event Engineering's look, and phones |
| `cooper/edge-cases` | `39d1b1f`, and the next commit | Fixes from trying to break it all, and a public form fix |

### 1. Staff backend

**What changed**

- Staff sign in at `/admin` with a link emailed to them. There are no passwords.
- Staff can log and edit jobs, turn them on or off the website, fill in missing details, and read enquiries.
- The public pages moved to `app/(site)`, so `/admin` has its own layout.
- A job switched on appears on the website straight away, without a redeploy.
- "Needs details" in /admin replaced `docs/job-details-review.md`.
- `npm run db:import` skips jobs already in Supabase, so it can't undo staff edits.

**Decisions**

- Being signed in isn't enough. The database only shows drafts, enquiries and drawings to people in the new `staff` table, and /admin always acts as the signed-in person, never with the secret key.
- Only the secret key can add staff: `npm run staff:add -- name@example.com --name=Name`.
- Photos are resized in the phone or browser before upload. Draft photos sit in the public `media` bucket, so anyone with the exact link can open one.

### 2. Safety nets

**What changed**

- Every change to jobs, images and enquiries is saved in a history, shown in plain English with "Restore this version".
- Saving shows an Undo button.
- Deleting moves things to a bin for 30 days.
- **Export everything** (or `npm run db:export`) downloads every table as JSON and CSV in a zip.
- /admin asks before binning, restoring or leaving with unsaved changes.
- `npm run dev:local` runs the site against a local copy of the database in Docker, so testing never touches the live one.

**Decisions**

- Nobody can change the history, not even the secret key or the Supabase dashboard.
- Nothing can be deleted without going to the bin first.
- After 30 days the bin is emptied by a daily Vercel task (`vercel.json`). Deleting an enquiry for good also erases what it said from the history, keeping only who binned it and when.
- Any new table staff can edit must be covered: `npm test` fails until it is.

### 3. Job tags, clients, locations and search

**What changed**

- Each job has engineering tags: structure type, indoor or outdoor, temporary or permanent, largest size, and materials.
- `npm run jobs:tags` suggests tags from the words on each job's page and lists them in `docs/job-tags-review.md`.
- Clients and locations are listed once each, and stay matched to the jobs.
- Search runs in the database (`search_jobs()` and `similar_jobs()`), with synonyms ("hanging" finds "suspended").
- Press Cmd+K (Ctrl+K on Windows) to search from any screen in /admin.

**Decisions**

- What small, medium and large mean is one row in `scale_limits`. Change it there and every job and filter follows.
- Search lives in the database so the phone app can use the same search.
- Add synonyms in the `search_synonyms` table.
- Tag suggestions are only saved after review. Many suburbs were guessed from the venue, because the old website often just said "Sydney".

### 4. Enquiries CRM, and refinements

**What changed**

- Enquiries now move through New, Contacted, Quoted, Won and Lost. Staff see them on:
  - **My day:** what needs doing today
  - **a board:** drag cards between statuses
  - **a list:** with saved filters and changing several at once
  - **Numbers:** pipeline value, win rate and response time
- Each enquiry has a timeline, notes, files, a follow-up date, an event date, a quote, other enquiries from the same contact, and Convert to job.
- Replies are built from templates and links to similar past jobs.
- Cmd+K finds enquiries too, and Undo can take back several changes at once.

**Decisions**

- Staff can't change what a customer wrote. Notes can be binned but not rewritten.
- Replies are copied into your own email, never sent from the site.
- Convert to job makes a draft that stays off the website, and doesn't copy the customer's message, because a job can go on the website.
- Response time counts until an enquiry leaves New. Spam goes in the bin, not Lost, so it doesn't skew the numbers. Quotes don't include GST.

### 5. Polish

**What changed**

- /admin has the public site's logo, colours and fonts, with one set of buttons, pop-ups and spacing.
- On a phone the menu sits along the bottom, and every screen fits.
- Screens show outlines while loading, empty states and clear errors.
- Press ? on any screen for keyboard shortcuts.
- Playwright browser tests cover the main flows, on the local database only (`npm run test:e2e`).
- Before and after screenshots are in `docs/admin-polish/`.

### 6. Edge cases

This session tried to break /admin: two people editing the same record, a phone and a computer at once, slow, offline and dropped connections, logins expiring mid-edit, odd input, and someone who isn't staff trying every page and database call. Each problem below got a test that failed first, then a fix.

**What changed**

- **Two people at once:**
  - Saving a job no longer wipes out someone else's newer changes. It lists them and asks first.
  - Needs details, reply templates and Restore check the same way.
  - A screen that's out of date can't undo what was done on a phone. Before, it reset a Won $12,500 enquiry to Quoted with no amount.
- **Dropped connections:** sending a new job or note again adds it once, not twice.
- **Expired login:** saving says you're signed out and keeps what you typed. Sign out works even when the login has already expired.
- **Unsaved work:** leaving with a half-written reply now asks first.
- **Restores:** an enquiry can be restored after its job is deleted for good, or after the person handling it has left.
- **Dates:**
  - A mistyped year (0202) no longer stops an enquiry becoming a job.
  - Dates must now fall between 1990 and 2100, on the public form too.
  - "Received" dates show Sydney's date. Before, they were a day early for anything sent before about 11 am.
  - Won and Lost enquiries stop asking for follow-ups.
- **Search and layout:** "jose" finds "José". Long names without spaces no longer push phone screens sideways.
- **Public enquiry form:** pressing Send again after the connection drops saves the enquiry once, and emails the team once. If the customer changes it before sending again, the new version is saved too.

**Decisions**

- A job conflict asks the person, rather than merging both sets of changes automatically. Whatever they overwrite stays in the history.
- On an enquiry, a change is refused only when one of the same fields has changed since the screen loaded. Edits to different fields don't clash.
- The public form still saves enquiries if its migration (`20261205000008`) isn't on the database yet, so deploying the code first can't lose any. They just aren't checked for repeats until it is.

**Checked and fine:** someone who isn't staff, signed in or not, gets nothing from any page, route, table, database function or file bucket. Undo after someone else's edit is refused. Offline saves keep what was typed.

### 7. Security review fixes

Vercel's security review found three problems, repeated on every branch. All three are fixed on `cooper/edge-cases`, with tests that failed on the old code, and the database part (`20261205000009_security_fixes.sql`) is on live.

- **Uploads:** each visitor gets upload links for up to 15 files a day, and everyone together 200. Drawings from forms never sent are deleted the next day.
- **Page HTML:** cleaned again whenever a page is shown, so HTML saved straight to the database can't run scripts.
- **Bin dates:** the database stamps when something was binned and refuses any other date, so nothing can be backdated to be deleted early.

**Decisions**

- Visitors are counted by a keyed hash of their IP address, not the address itself.
- Restoring a version that was in the bin gives it a fresh 30 days.
- Pages are checked without PostCSS, because Next.js won't prebuild a page that does anything random. The build still uses it.

### Open, and what needs Dad

**Before anything goes live (Dad's OK)**

1. Review and merge the six branches in order, from `cooper/staff-backend` to `cooper/edge-cases`.
2. ~~Apply the migrations to the live database~~ Done on 5 December, with Dad's OK: live has every migration through `20261205000009`. Backups from before each step are in `backups/` (not in git).
3. ~~Run `npm run jobs:tags -- --apply` on live~~ Done on 5 December: 92 jobs. Staff can still correct any guessed suburbs on each job's page.

**Set-up on the live site**

- **Supabase Auth:** turn off "Allow new users to sign up", and add the site's address to the redirect URLs.
- **Vercel:** set `CRON_SECRET`, so the bin is emptied daily.
- **Resend:** set `RESEND_API_KEY`, `FORMS_EMAIL_FROM` and `FORMS_EMAIL_TO`. Until then nobody is emailed about enquiries, so someone has to check /admin.
- **Staff logins:** add everyone with `npm run staff:add`.

**For the phone app**

`updateEnquiry`, `saveJob`, `addNote`, `saveTemplate` and `restoreVersion` now also take what the screen showed, or a request id. Anything that calls them needs to pass it.

**Known and not fixed**

- Searching only symbols or emoji lists every job.
- Staff can't clear an event date the customer gave, because the screen falls back to it.
- Beyond the upload limits, the public forms have no rate limiting except the hidden honeypot field.
- The enquiry screens load the newest 1,000 enquiries.

**Housekeeping:** a `next dev` started by an earlier session on port 3000 was still serving an out-of-date build. Restart it before testing on it.

## 5 December 2026, evening: release check and shared knowledge base

**Objective:** recover the context after the Claude → Codex → Claude handover, set up a knowledge base in the repository that every agent shares, and check the release and its security review without changing production.

**Work done (branch `cooper/knowledge-base`, documentation only):**
- Added [`PROJECT_PROGRESS.md`](PROJECT_PROGRESS.md) as the single source of truth, and `CLAUDE.md`, which imports `AGENTS.md`, so Claude Code and Codex follow the same rules. Added a knowledge-base workflow section to `AGENTS.md`, keeping Codex's additions.
- Archived Codex's `HANDOFF.md` word for word in `docs/history/`. `HANDOFF.md` now just points to the knowledge base.

**Verified (read-only):**
- `main` = `941cb9e` (PR #10), with files identical to `e248507`. Every branch is contained in `main`; PR #9 is the only open PR, and redundant.
- **Production** (`event-engineering-website.vercel.app`, deployed from `941cb9e`): public pages return 200, with no console errors or broken images. The enquiry form shows "isn't switched on yet". `/admin`, export and cron return 404, because **no environment variables are set**. The real domain still runs WordPress.
- **Live Supabase:** 17 of 17 migrations, nothing extra.
- **Security Review:** one open finding on `main`, #14 (purge can delete another job's photos). The `e248507` fixes are closed (#11–#13). #1–#10 are on stale branches.
- **Unit tests:** 73/73 in 22 of 23 runs, including 15 in a row in a dedicated loop. The one failure came in a run alongside other commands, and its output didn't record which test failed. Lint and typecheck pass.

**Decisions:** none affecting the app. The knowledge base lives in the repository because agent memory doesn't move between tools.

**Not tested in production:** sign-in, `/admin`, CRM, search and saving enquiries. Production isn't connected to Supabase, and testing them would need real logins or would create records.

**Open issues:** finding #14; switching on `/admin` in production (needs approval); the intermittent unit test; public-page sideways scroll; closing PR #9 and deleting merged branches.

**Next:** fix #14 on a new branch, with a regression test.

## 5 December 2026, evening: security diagnosis and read-only audit

**Objective:** find out why Vercel's Security Review fails on `main`, and audit `main`, live Supabase and production without changing anything.

**Work done:** read-only checks only, and no code changes. Results are in [`PROJECT_PROGRESS.md`](PROJECT_PROGRESS.md) §10:
- `vercel security vulnerabilities`, and the GitHub check run on `941cb9e`
- `supabase db lint`, `db advisors --type security`, and read-only catalog queries on live
- `npm audit --omit=dev`
- `curl` of the production headers, `robots.txt` and meta tags
- 20 more unit-test runs, four at a time

**Verified:**
- The Security Review check fails only because of finding #14. Its summary links to the open findings filtered to `main`, and #14 is the only one. #1–#10 are on merged branches, and their fixes (`safeHtml`, `stamp_bin`, `allow_uploads`/`unclaimed_uploads`) are in `main`.
- The audit (ranked A1–A10 in §10) found three things to fix:
  - Google can index `event-engineering-website.vercel.app`.
  - Live Supabase allows sign-ups.
  - Production sends no security headers beyond HSTS.
- Database lint and `npm audit` are clean. RLS keeps strangers out of every private table and bucket.
- Unit tests: 0 failures in 20 runs under load. The one earlier failure is still unexplained.

**Decisions:** none. Every fix waits for Cooper's approval.

**Files:** `docs/PROJECT_PROGRESS.md`, `docs/dev-log.md`.

**Next:** with approval, `noindex` on `*.vercel.app`, then #14, each on its own branch from `main`.

## 5 December 2026, evening: noindex on vercel.app (PR #11)

**Objective:** keep `*.vercel.app` out of Google while the real domain still runs WordPress (audit item A1).

**Work done:** on `cooper/noindex`, from `main`, commit `016374f`:
- `next.config.ts` `headers()` sends `X-Robots-Tag: noindex` on every path when the host matches `.*\.vercel\.app`.
- `robots.txt` is unchanged and still open, so crawlers can see the header.
- Opened PR #11; not merged.
- Installed `gh` and signed in, so agents can open PRs from now on.

**Decisions:** a header rather than a `robots.txt` block, because Google can't see a noindex on a page it isn't allowed to crawl. Matching on the host means the real domain needs no change at cut-over.

**Tests:**
- New `tests/noindex.test.ts`: uses Next's own `matchHas`; failed before the change.
- 76/76 unit tests, lint, typecheck, and a production build with no environment variables.
- `next start` on that build: `.vercel.app` hosts get the header on `/`, `/robots.txt`, a project page and `/about/`; `www.eventengineering.com.au` doesn't.

**Next:** after Cooper says "merge it" and production redeploys, run `curl -sI https://event-engineering-website.vercel.app/ | grep -i x-robots-tag`.

## 5 December 2026, evening: security hardening, merges and clean-up

**Objective:** fix the audit's code issues, publish the knowledge base and noindex, smoke-test production, and tidy the repository.

**Work done:**
- **Merged** PR #12 (knowledge base) and then PR #11 (noindex), as merge commits, on Cooper's "merge it". Both production deployments were Ready, and `curl` showed `x-robots-tag: noindex`.
- **`cooper/security-hardening`** (`0797706`, `ee0309c`), pushed with no PR, as asked:
  - **#14:** the purge takes a binned job's photos only from its image fields across its history. It keeps any photo another existing job mentions, now or in its history. Pages of 1,000 rows are read in full.
  - **#15** (found by the scan in the first fix): malformed stored JSON can no longer throw and stop the clean-up.
  - **Headers:** nosniff, Referrer-Policy, Permissions-Policy, enforced `frame-ancestors 'none'` with `X-Frame-Options: DENY`, and a report-only CSP.
  - **Migration `20261205000010_tighten_grants.sql`:** revokes EXECUTE on public trigger functions from `public`, `anon` and `authenticated`, and INSERT, UPDATE and DELETE on 12 content tables and views from `anon`. Applied to the local database only.
  - **Flaky test:** see below. `npm test` now uses the spec reporter.
- **Clean-up:** closed PR #9 with a comment, deleted the 11 merged `cooper/*` branches on GitHub and locally, and pruned. `cooper/security-hardening` was kept.

**Decisions and why:**
- **Keep rather than delete:** a photo is kept if any other existing job mentions it anywhere, in any version. That's conservative: a wrong guess leaves an unused file, never deletes a live photo.
- **Jobs deleted for good don't protect photos,** or nothing would ever be cleaned up.
- **The CSP is report-only,** so pages can't break before it's tuned. Framing is blocked outright.
- **Only `anon` lost content writes,** because staff (`authenticated`) still need them.
- **Trigger functions found by query,** so the migration catches every one, including `stamp_bin`.

**Flaky test, found:** "the list: staff only, and notes count as activity" (2 failures in 63 runs). Postgres keeps times to the microsecond, and a JavaScript `Date` keeps milliseconds. A note added within a millisecond of the last change compared as "not later". PGlite showed this directly: the database said later, JavaScript said not. The test now compares in SQL, and the bin-date tests compare to the database's own time instead of the computer clock.

**Tests:**
- **Unit:** 82/82 in 20 of 20 runs.
- **Proof the new tests catch the old bugs:** the #14 browser test failed on `main`'s purge (the other job's photo was deleted). The #15 unit test failed on `0797706` with a `TypeError`. The permission tests failed without the migration.
- **Browser:** 56/56 locally. **Also passed:** lint, typecheck, a production build with no environment variables, and headers checked on `next start`.
- **Vercel scan of the branch:** 0 open findings.
- **Production smoke test** (read-only): see `PROJECT_PROGRESS.md` §12.

**Open:**
- merging the branch
- the migration on live (approval)
- turning off sign-ups (dashboard)
- enforcing the CSP
- `/admin` in production

**Next:** Cooper reviews `cooper/security-hardening` and the migration.

## 5 December 2026, end of day: hardening merged, migration on live, environment check

**Objective:** merge the security hardening, apply its migration to live, verify, and record what production still needs.

**Work done:**
- **PR #14** (`cooper/security-hardening`): opened, checks passed (Security Review included), and merged as a merge commit (`68fcf16`) on Cooper's "merge it". Production deployment Ready.
- **Live database**, with Cooper's approval:
  - fresh backup `backups/live-2026-12-05-1816-schema.sql` and `-data.sql` (gitignored)
  - the dry run listed only `20261205000010`
  - applied with `supabase db push`; live has 18 of 18

**Verified (read-only):**
- **Jobs:** a visitor's key on live sees 98 jobs, and the production sitemap lists 98 job pages.
- **Trigger functions** callable by `anon`/`authenticated`: 0. The remaining advisor warnings are intended (`is_staff`, `export_tables`, `restore_version`, `staff_names`, leaked-password protection).
- **Correction to the request:** `anon` has **no** INSERT on `form_submissions` or `upload_links`, and never had. Migration `20261203000003` revoked it on 3 December, `20261205000009` never granted it, and the 18:16 backup, taken before the migration, has no such grant. The public form writes on the server with `SUPABASE_SECRET_KEY` (`lib/supabase/config.ts`), so nothing changed and nothing is broken.
- **Production headers** (`curl`): all the new ones are present, alongside noindex and HSTS.
- **Vercel scan of `main`:** "No open vulnerabilities match these filters"; #14 is closed. Ten stale findings (#1–#10) on deleted branches still show at project level.
- **Environment variables (names and targets only):**
  - the three Supabase variables are **Preview only**
  - the team-shared `CRON_SECRET` **is linked to this project, for Preview only**
  - Production and Development have **none**
  - the Resend variables are set nowhere

**Decisions:** none new. Production environment variables, Auth settings and staff wait for approval.

**Next:** see `PROJECT_PROGRESS.md` §1 "Next session".

## 6 December 2026: `/admin` reload loop in `npm run dev:local`

**Objective:** find out why `/admin` reloaded about once a second in local development, each time logging "The server could not finish this Suspense boundary", then fix the cause. **Local development only: production and Vercel were never affected.**

**Diagnosis (all verified 2026-12-06):**
- **No server error.** Next's dev log (`.next/dev/logs/next-development.log`) had about 1,000 page loads in a few minutes, each followed by "✓ Compiled in ~1ms", and no server-side error. The Suspense message came from renders cut short by the reloads; it disappears with them.
- **Not a file change.** A recursive watch of the project folder during a 111-reload loop saw only Next's own log file change.
- **Not the home folder as root.** `next dev` warns about an empty `~/package-lock.json`, but Next's `findRootDirAndLockFiles` still picks the project folder: it won't go above the Git repository or into the home folder.
- **Not the app's code:** `KeepFresh` only refreshes once a minute, and nothing redirects. The loop also happened on `/admin/login/` and `/`.
- **The mechanism**, from the browser's dev websocket and Next's source (`hot-reloader-turbopack.js`):
  1. Each page load subscribes to its client chunk.
  2. Turbopack answered with `restart` instead of "no changes".
  3. Next passed that on, so the page reloaded, and raised its HMR version, which logs "Compiled".
  4. Pages rendered before the version rose then got `reloadPage: "HMR hash mismatch"`.
  5. So each load set off the next.
- **The trigger:** restarting `next dev` with Turbopack's cache from an earlier session (`.next/dev/cache`, 824 MB here), when the **first** page opened is the sign-in link (`/admin/auth/confirm/` → `/admin/`), as with the link `dev:local` prints. Tested on a separate dev server: a disposable worktree on port 3100, local Supabase only.
  - fresh cache: 0 loops
  - warm restarts without the fix: **5 of 5** had spurious compiles (43–419); **2 of 5** never stopped reloading within 30 s
  - warm restarts with the fix: **0 of 6**
  - Opening `/admin/login/` first after a warm restart, without the fix, didn’t trigger it (0 of 6).

**Fix (`cooper/fix-admin-reload-loop`):**
- `experimental.turbopackFileSystemCacheForDev: false` in `next.config.ts`, as documented in `node_modules/next/dist/docs/.../turbopackFileSystemCache.md`.
- `next dev` now compiles from scratch after each restart, which makes the first compile a little slower.
- `next build` still keeps its cache.

**Tests:**
- `tests/dev-cache.test.ts` checks that `next dev`'s cache is off and the build cache isn't. It failed without the fix.
- `tests/e2e/reload-loop.spec.ts` checks that the sign-in link, `/admin/`, `/admin/login/` and `/` each load once with no Suspense error. It guards the symptom but **can't recreate this trigger**: Playwright always opens `/admin/login/` first to check the server is up. It passed with and without the fix.
- Results: unit **84/84**, browser **60/60** (local database), lint, typecheck and a production build (local Supabase values, Resend off) all pass.

**Also found, not changed:**
- In development, the report-only CSP logs about 90–150 "unsafe-eval" messages per page load, and Next forwards each one to the dev log (`PROJECT_PROGRESS.md` §13).
- The empty `~/package-lock.json` warning (§13).

**Next:** Cooper reviews the PR. After merging, restart `npm run dev:local`; until then, deleting `.next/dev/cache` before starting avoids the loop.

## 6 December 2026: autonomous workflow set up

**Objective:** Cooper gives notes; agents work through a backlog without him, and he reviews finished PRs.

**Work done (`cooper/autonomous-workflow`):**
- **PR #16 merged** on Cooper's "merge it" (`4d68d53`), and production deployed it (Ready). Then `.next/dev/cache` was deleted and `npm run dev:local` restarted. The log confirms the dev cache is off (`⨯ turbopackFileSystemCacheForDev`) and the local database is in use.
- **`docs/PROJECT_PROGRESS.md`** gains three sections at the top: **Backlog** (ordered, with statuses), **Review queue** and **Handoff**. The 5 December "Next session" list is superseded by the Backlog; every item moved across.
- **Rules:** `AGENTS.md` gains § Autonomous workflow: the loop, what's pre-approved, when to stop and ask, committing work in progress and updating the Handoff, and ASSUMPTION for undecided Stage 2 questions. `CLAUDE.md` points to it. `HANDOFF.md` now points to the Handoff section.
- **Backlog seeded in Cooper's order:**
  - A: Dad's account settings (blocked)
  - B: production environment variables and `/admin` (blocked on A)
  - C: Stage 2 Project Finder
  - D: the CSP dev-log flood
  - E: enforce the CSP (blocked on B)
  - F–J: the rest of the 5 December list
- **Dev origin:** `192.0.0.*` added to `allowedDevOrigins` (the Mac's "Network" address was `192.0.0.2`), with `tests/dev-origins.test.ts`, which uses Next's own matcher.

**Decisions:**
- The rules are written once, in `AGENTS.md`. `CLAUDE.md` already imports that file, so a copy would only drift.
- The "plan first, then implement" line in Communication is marked superseded: plans now go in the PR or `docs/`, and work continues.

**Next:** Backlog C, Stage 2 Project Finder: `docs/stage-2.md` first.

## 6 December 2026: Stage 2 Project Finder started (paused, draft PR #18)

**Objective:** Backlog C. Paused at Cooper's request (usage limit). The exact next steps are in the Handoff in `PROJECT_PROGRESS.md`.

**Work done:**
- **PR #17 (autonomous workflow)** merged on Cooper's "merge it" (`f85f958`).
- **`docs/stage-2.md`:** requirements and acceptance criteria AC1–AC14.
- **Migration `20261206000001_shares.sql`:**
  - **`shares`:** protected with history, bin and undo. Staff only, and only withdrawing (`deleted_at`) is allowed.
  - **`share_opens`:** stores only the time of each open.
  - **`create_share()`** runs with the function owner's rights and checks staff and public jobs, and the request ID. **`share_page()`** returns only public fields of public jobs. **`record_share_open()`** skips staff. **`list_shares()`** lists shares for the finder.
  - Applied to the **local** database only.
- **`tests/shares.test.ts`:** 8 tests. 94/94 unit tests pass.
- **Finder screen, actions, manifest and icons:** written; lint and typecheck pass. Not yet run in a browser.

**Decisions:** every ASSUMPTION is listed in `docs/stage-2.md` and in PR #18 as a question for Dad and Jeremy.

**Not done:**
- the finder's CSS (the build fails without it)
- the proxy and sign-in return
- the share page and open route
- noindex headers
- browser tests and screenshots

**Next:** the Handoff steps 1–10.

## 6 December 2026: Finder recovery and noindex headers

Codex verified a clean stage-2-finder branch at 46f5332. Handoff already had steps 1–5, including finder.css, so those were preserved. Added the requested Pausing and usage limits rule from PR #19 and noindex/nofollow response headers for Finder and share pages on every host. Lint, typecheck and 95 unit tests pass. Work continues on draft PR #18 with local browser tests, screenshots and build verification next. No new product assumptions.

## 6 December 2026: Finder browser acceptance checks

Added tests/e2e/finder.spec.ts. Both phone profiles exercise Finder sign-in return, matching search results, three-job limit, hidden-job exclusion, public share content, private-field exclusion, JavaScript opens versus plain requests and staff views, opens shown in Finder, withdrawal, Undo, dead links, noindex, sitemap exclusion and manifest/icon responses. Axe and horizontal-overflow checks pass at 375 px. Added synthetic TEST screenshots for both profiles. Lint and typecheck pass, and an isolated production build against local Supabase passes. Next: full browser regression suite and final review update. These are Chromium device emulations; physical phone installation and iOS standalone authentication remain unverified.


## 6 December 2026: Finder ready for review

Completed Backlog C's remaining local verification. All 62 browser tests pass, including the existing admin and security checks. Lint, typecheck, 95 unit tests and the isolated production build with local Supabase and email disabled pass. Phone screenshot inspection caught the white logo on the pale share-page background; a dark header fixes its contrast. The phone tests and screenshots were refreshed.

Commits before this final review update: 32c59fb (noindex and pausing rule), f9424f5 (Finder acceptance coverage). PR #18 targets main. Backlog C is in review and the Handoff points to review rather than unfinished implementation. The optional admin navigation link is deferred as an ASSUMPTION. Physical installation and standalone iPhone authentication are unverified, and the previous claim that initiating email login from the standalone app solves that problem has been corrected to recommend Safari pending a device check. The migration is local only. No live database or hosting settings were accessed.

## 6 December 2026: automatic Claude → Codex handoff, and the dev CSP flood (Backlog D)

**Objective:** Cooper is away. Set up and test an automatic handoff to Codex if Claude hits its usage limit, then carry on with the backlog.

**Handoff (local to Cooper's Mac; nothing committed except this note):**
- **Codex CLI:** 0.173, bundled with the ChatGPT app, signed in with ChatGPT (`codex login status`).
- **Claude Code:** the VS Code extension's 2.1.333 has a `StopFailure` hook. It fires instead of `Stop` when an API error ends a turn, with `error` such as `rate_limit`.
- **Hooks**, in the gitignored `.claude/settings.local.json`:
  - `StopFailure` logs every event, and only `rate_limit` starts a detached supervisor.
  - The supervisor waits 3 minutes, checks that Claude's transcript hasn't changed and the handoff wasn't cancelled, then runs `codex exec` once, with a one-shot marker, no retries and no second launch.
  - `UserPromptSubmit`: any new message from Cooper cancels a pending handoff, and while Codex runs, prompts to Claude are blocked with how to stop it.
  - Scripts, state and logs are in `.agent-handoff/`, excluded through `.git/info/exclude` so no branch can commit them.
- **Tested (verified 2026-12-06):**

  | Test | Result |
  | --- | --- |
  | Real Claude Code `StopFailure` events (unknown model name) in long-lived stream-json mode, as the VS Code extension runs | 3 of 3 reached the hook, and no handoff (not a usage limit) |
  | Same, in one-shot `claude -p` mode | only 1 of 3 reached the hook: the process exits before its fire-and-forget hooks finish (not the VS Code case) |
  | Simulated `rate_limit` events (test state, 5 s grace), then a new prompt | cancelled |
  | Same, then Claude's transcript changes | cancelled |
  | Same, left alone | Codex launched once with a harmless read-only prompt: `git status`, `docker ps`, `gh auth status`, `git ls-remote` and `git push --dry-run` all succeeded in its sandbox, no files changed, exit 0 |
  | A prompt to Claude while Codex ran | blocked |
  | A second `rate_limit` | not launched ("already used") |

- **Not tested:** a real usage limit. It can't be triggered on purpose. The real one-shot marker is unused, so the handoff is armed.

**Backlog D (`cooper/dev-csp-quiet`, PR #20):**
- **Measured on `npm run dev:local`:** every page logged 92–142 CSP reports, all of them `script-src` eval. This covered `/`, `/about/`, a project page, `/admin/login/`, `/admin/` and `/finder/`.
- **Fix:** `cspFor(dev)` in `next.config.ts`. Only when `NODE_ENV === "development"` (what `next dev` sets) does the report-only policy add `'unsafe-eval'`. `next build` and `next start` set `production`.
- **After:** 0 reports on all six pages in development. A production build's headers have `script-src 'self' 'unsafe-inline'` and no `unsafe-eval`.
- **Test:** in `tests/headers.test.ts`, production never allows eval, development adds only that, and the policy the tests see equals production's.
- **Checks:** lint, typecheck, unit tests 96/96, browser tests 62/62 (local database), production build with local values and Resend off.

**Decision:** ASSUMPTION (in the PR): stacked on #18's branch, so this PR shows only its own change.

**Next:** Backlog H (read-only check), then I and J.

## 6 December 2026: stale Vercel findings checked (H); public pages no longer scroll sideways (I)

**H (read-only check):**
- `vercel security vulnerabilities list` for the repository: #1–#10 are all **open**, and none has been updated since it was created (3–5 December).
- Their branches (`cooper/project-finder-data`, `staff-backend`, `safety-nets`, `job-tags-search`, `enquiries-crm`, `admin-polish`) no longer exist on GitHub.
- `main` has none open.
- The earlier note that they'd close when their branches were retired was wrong, and is marked superseded in §10.
- Dismissing them is a Vercel action, so it waits for Cooper. The reason to give: fixed on `main` in `e248507`, and the branch is deleted.

**I (`cooper/small-fixes`):**
- **Measured** on the local dev server, on all 162 public pages at 375 px and 1280 px: 243 of 324 scrolled sideways.
  - Phones: the footer's three accreditation badges were fixed at 121 px and didn't fit (+47 px).
  - Computers: the full-width carousel's "next" arrow sits 22 px past the screen's edge, by design. Its other half was only visible by scrolling.
  - Two pages had a long web address or word that wouldn't wrap: +144 px and +39 px.
- **Fix (CSS only):**
  - the badges can shrink on narrow screens; they stay 121 px from tablet width up
  - `.prose` breaks a word only when it can't fit
  - the public `<main>` has `overflow-x: clip`, which hides exactly what was already off-screen and keeps sticky positioning working
  - `/admin` is unaffected
- **After:** 0 of 324. Badges are unchanged at 768 px and 1280 px. The arrow's position is unchanged.
- **Test:** `tests/e2e/public-layout.spec.ts` checks 4 pages at 2 widths. Without the fix, 6 of 8 failed with the measured overflow (47, 144, 39, 22, 22, 22). With it, 8 of 8 pass. `/` passed either way, because its footer images load lazily.
- **Checks:** lint, typecheck, unit tests 96/96, browser tests 70/70 (local database), production build with local values and Resend off.

## 6 December 2026: README §Supabase brought up to date (J)

**Change:** `README.md` §Supabase no longer says "Not set up yet". It now says:
- the live database is set up, with every migration on `main` (18, verified 5 December)
- `.env.local` points at live, so data-changing scripts and migrations need Cooper's approval and a backup
- use `npm run dev:local` for development
- previews read live data, while production serves the generated JSON until its environment variables are set
- how new migrations are applied

The original setup steps are kept as "set up a new project". Documentation only.

**Status:** all authorised backlog work is done or blocked. Open for review:
- #18 (Stage 2)
- #19 (pausing rule)
- #20 (D), stacked on #18
- #21 (I and J, and H recorded), stacked on #20
