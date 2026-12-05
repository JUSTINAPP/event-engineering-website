# Event Engineering: project knowledge base

The single source of truth for any agent or person working on this repository (Claude Code, Codex, ChatGPT, Claude). At the start of every session, read **Backlog**, **Review queue**, **Handoff** and **§1 Current checkpoint**.

- **Keep Backlog, Review queue, Handoff and §1 short and current.** Replace them, don't append to them.
- **Detailed history** goes in [`docs/dev-log.md`](dev-log.md): one dated entry per meaningful task.
- **How to build and run things** is in [`README.md`](../README.md).
- **Agent rules** are in [`AGENTS.md`](../AGENTS.md), which `CLAUDE.md` imports.

**Labels used here:**
- **Verified (date):** checked directly at that time.
- **Reported:** taken from an earlier session or another agent, not re-checked.

**This repository is public on GitHub** (verified 2026-12-05: its API answers without a login). Never commit credentials, environment values, project refs, sign-in links, database dumps, or customer or enquiry data.

**How work happens:** agents work through the **Backlog** below without waiting, following the loop in [`AGENTS.md`](../AGENTS.md) § Autonomous workflow. Cooper reviews finished PRs from the **Review queue**. **Handoff** says exactly where the current work is, so any session or agent can carry on.

---

## Backlog

Work top to bottom: take the first `todo`. Statuses: `todo`, `in progress`, `in review` (PR open), `blocked: reason`, `done` (merged; remove it a session later).

| # | Task | Status |
| --- | --- | --- |
| A | **Dad's account settings.** <br>• Make Cooper a **Member** of the Vercel team. <br>• Turn **off sign-ups** in Supabase Auth (§10 A3). <br>• Add the production address to Supabase Auth's **redirect URLs**. <br>• Decide whether the GitHub repository should be **private**. | blocked: waiting on Dad (Vercel/Supabase/GitHub settings) |
| B | **Production environment variables, then `/admin` on production.** <br>• Move `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` to **Production**. Mark the secret key **Sensitive** and give it the Production target only. <br>• Add the Production target to the shared `CRON_SECRET`. <br>• Invite staff on live (`npm run staff:add`). <br>• Redeploy, then verify sign-in and `/admin` on production, and that the daily clean-up runs. | blocked: needs A; Vercel settings and live staff changes need Cooper |
| C | **Stage 2: Project Finder at `/finder`, for Jeremy.** <br>• A plain-word search over past jobs, using `search_jobs()`. <br>• Pick 2–3 jobs and add a note. <br>• Make a share link to a clean public page, and see when it's opened. <br>• "Add to Home Screen" on a phone. <br>• Requirements and acceptance criteria go in [`docs/stage-2.md`](stage-2.md) **first**, then build. The PR includes phone screenshots. | in progress: **draft** PR #18, `cooper/stage-2-finder` (about half built; see Handoff) |
| D | **Stop the report-only CSP flooding the dev log** (development only): about 90–150 "unsafe-eval" messages per page load are forwarded to the dev server log (§13). | todo |
| E | **Enforce the CSP** (switch from report-only) once production is verified. Review what it reports on public pages and `/admin` first. | blocked: needs B verified on production |
| F | **Enquiry emails:** `RESEND_API_KEY`, `FORMS_EMAIL_FROM` and `FORMS_EMAIL_TO` are set nowhere, so nobody is emailed about enquiries. | blocked: sends email and may cost money; needs Cooper |
| G | **Decide whether preview deployments should use live data.** They have the live keys, including the secret key (§1 note). The options are a separate Supabase project for previews, or relying on Vercel deployment protection. | blocked: Cooper/Dad decision; Vercel/Supabase settings |
| H | **Stale Vercel findings #1–#10** (deleted branches): check whether they close on their own. Record why before any dismissal. | todo (check); blocked: dismissing needs Cooper |
| I | **Public pages scroll sideways** a little (carousel arrow, §13). | todo |
| J | **README §Supabase is stale** ("Not set up yet"). | todo |

## Review queue

PRs ready for Cooper, oldest first. Merge only on Cooper's "merge it".

| PR | Summary | How to try it | Decide |
| --- | --- | --- | --- |
| [#19](https://github.com/JUSTINAPP/event-engineering-website/pull/19) `cooper/pausing-rules` | • Adds Cooper's standing rule for pausing and usage limits to `AGENTS.md`: small steps, each committed; no big starts near the end of a session; what "pause"/"wrap up" means. <br>• Documentation only. | Read `AGENTS.md` § Autonomous workflow → Pausing and usage limits. | Is the wording right? Merge? |
| *(draft)* #18 | Stage 2 is still a **draft**, not ready for review. | | |

## Handoff

*Updated 2026-12-06 by Codex. Steps 1–6 and 8–9 pass local checks. The isolated local production build passes. Next: full browser regression suite, final PR update and review queue.*

- **Doing now:** Backlog C, Stage 2 Project Finder.
  - Branch: `cooper/stage-2-finder`.
  - **Draft PR #18 into `main`**. Main already has PR #17, which this branch was stacked on.
  - Requirements and acceptance criteria AC1–AC14 are in [`docs/stage-2.md`](stage-2.md). Read that first.
- **Done and tested:**
  - Migration `supabase/migrations/20261206000001_shares.sql`. It adds:
    - the `shares` table (protected: history, bin and undo) and the `share_opens` table
    - `create_share()`, `share_page()`, `record_share_open()` and `list_shares()`
    - Applied to the **local** database only. **Not on live**: applying it needs Cooper's approval and a backup first.
  - `shares` added to `lib/admin/records.ts`, so the bin, history, undo and purge cover it.
  - `tests/shares.test.ts`: 8 tests covering AC3–AC7, AC10 and AC14. 94/94 unit tests passed.
- **Written, but not yet run in a browser or tested.** Lint and typecheck pass.
  - `lib/finder/shares.ts`: `sharePage()`, `listShares()` and `isShareCode()`.
  - `lib/finder/actions.ts`: `makeShare()`, a Server Action with a request ID.
  - `components/finder/Finder.tsx`:
    - search through `/api/search/`
    - pick up to 3 jobs, a label and a note, then "Make link"
    - Share (share sheet) or Copy
    - the "Links sent" list, with opens and Withdraw (uses `moveToBin`/undo from `lib/admin/undo.ts`)
  - `app/finder/layout.tsx`: admin CSS, `SafetyNets`, manifest and Apple web-app metadata, noindex.
  - `app/finder/page.tsx`.
  - Manifest and icons: `app/finder/manifest.webmanifest/route.ts` (the data is in `lib/finder/manifest.ts`), `icon-192.png`, `icon-512.png` and `apple-icon.png` (routes using `lib/finder/icon.tsx`).
- **Not started.** Next steps, in order:
  1. ~~`app/finder/finder.css`~~ **done** (2026-12-06). Make it phone-first: 375 px wide, 44 px tap targets, `.finder__*` classes as used in `Finder.tsx` and `page.tsx`, reusing the admin CSS variables.
  2. ~~`proxy.ts`~~ **done:** `/finder/` is guarded like `/admin/` and sets the `after-sign-in` cookie (`lib/admin/signed-out.ts`). `/share/<code>/` is checked with `isLiveShare()`, and anything else gets a 404.
  3. ~~Confirm route~~ **done:** it goes back to `/finder/` when that cookie is set.
  4. ~~Share page~~ **written:** `app/share/layout.tsx` (Suspense, noindex), `app/share/[code]/page.tsx` and `app/share/share.css`.
  5. ~~Open route~~ **written:** `app/api/share-open/route.ts` and `components/finder/CountOpen.tsx`.
     - Steps 4–5 pass lint and typecheck, but **have not been run in a browser or built yet**. First check them on `npm run dev:local`: make a share at `/finder/`, open `/share/<code>/` signed out, and check a dead code gives 404.
  6. **Done (2026-12-06):** added `X-Robots-Tag: noindex` for `/share/:path*` and `/finder/:path*`, plus a unit test like `tests/noindex.test.ts`.
  7. **Optional:** a "Project Finder" link in the `/admin` menu (`components/admin/StaffNav.tsx`, "more" menu). **ASSUMPTION** if added.
  8. **`tests/e2e/finder.spec.ts`:** AC1, AC2, AC3, AC5, AC6, AC8, AC9, AC11, AC12 and AC13 (axe and no sideways scroll at 375 px). Use E2E/TEST data and the local database only.
  9. **Phone screenshots** with Playwright `devices["Pixel 7"]` and an iPhone, saved under `docs/screenshots/stage-2/`.
  10. **Checks:** lint, typecheck, `npm test`, a build with local Supabase values and Resend off, and `npm run test:e2e`. Then mark PR #18 ready, update the Review queue and dev log, and set Backlog C to `in review`.
- **Verified (2026-12-06):** Finder browser flow passes with iPhone 13 and Pixel 7 profiles, including 375 px overflow and axe checks. Screenshots are in docs/screenshots/stage-2/. Lint, typecheck and isolated local production build pass.
- **Half-done:** full browser regression suite and final PR update. Optional admin-menu link deferred. Pausing rule copied from PR #19 into this branch.
- **Facts for C:**
  - `search_jobs()` is executable only by `authenticated`.
  - A public job is `published and show_on_website and deleted_at is null`.
  - `excerpt` is plain text: 0 of 108 local jobs have HTML in it.
  - `FoundJob.image` is a URL string; `share_page()` returns `featured_image` as `Img` JSON.
- **Local environment:**
  - `npm run dev:local` runs on port 3000 against local Supabase, started 2026-12-06 with a fresh `.next/dev/cache`.
  - Get a sign-in link with `npm run staff:add -- cooper@example.com --link`, using the local environment (see `scripts/dev-local.ts`). Never paste one into a file.

---

## 1. Current checkpoint

*Updated 2026-12-06 AEDT by Claude Code: PR #16 merged (dev reload loop); autonomous workflow set up (PR #17, open). Production, live database and Vercel settings are unchanged since 5 December.*

| Area | State | Evidence |
| --- | --- | --- |
| `main` | `f85f958`, the merge of PR #17 (autonomous workflow). Before that, `4d68d53` (PR #16, dev reload loop). | Verified 2026-12-06: `git log origin/main` |
| Branches and PRs | `cooper/stage-2-finder`: **draft** PR #18 (Stage 2, half built). #1–#8 and #10–#17 merged, #9 closed. | Verified 2026-12-06: `gh pr list` |
| Production | `https://event-engineering-website.vercel.app`, deployed from `4d68d53` (Ready). It sends `X-Robots-Tag: noindex`, nosniff, Referrer-Policy, Permissions-Policy, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, a report-only CSP, and HSTS. The sitemap lists 98 jobs. **No production environment variables**, so `/admin` returns 404, the enquiry form is off, and the clean-up can't run. | Verified 2026-12-06: `vercel ls` (deployment Ready). Headers verified 2026-12-05 with `curl`. |
| Live Supabase | **All 18 migrations applied**, including `20261205000010_tighten_grants.sql` (applied 6:20 pm with Cooper's approval, after backup `backups/live-2026-12-05-1816-*`). A visitor's key sees 98 jobs. Trigger functions callable by `anon`/`authenticated`: 0. Sign-ups are still **open**. | Verified 2026-12-05: `migration list`, read-only queries |
| Security | **`main`: 0 open findings** (Security Review passes on `68fcf16`; #14 and #15 closed). Ten stale findings (#1–#10) still show as open at project level, tied to branches deleted today. Remaining Supabase advisor warnings are intended (§10 A6, A10). | Verified 2026-12-05: `vercel security vulnerabilities list` |
| Vercel environment variables | **Preview only:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and the team-shared `CRON_SECRET` (linked to this project, preview target only). **Production: none. Development: none.** `RESEND_API_KEY`, `FORMS_EMAIL_FROM` and `FORMS_EMAIL_TO` are set nowhere. | Verified 2026-12-05: `vercel env ls --json`, `vercel api /v1/env` (names and targets only) |
| Tests | `main` (PR #16): 84/84 unit tests, 60/60 browser tests (local database), lint, typecheck and build pass. PR #17 adds 2 unit tests. | Verified 2026-12-06 |
| Local development | **`/admin` reload loop fixed and merged (PR #16).** After restarting `npm run dev:local`, following the sign-in link could make `/admin` reload many times a second ("could not finish this Suspense boundary"). Cause: Next 16.4.6 restoring `next dev`'s Turbopack cache from an earlier session. The fix turns that cache off for `next dev` only. Production and Vercel are unaffected. | Verified 2026-12-06: reproduced in 5 of 5 warm restarts, 0 of 6 with the fix (dev-log) |

**Note:** preview deployments have the live database's keys, including the secret key. Any branch's preview runs `/admin`, the forms and anything else against **live data**. Decide whether previews should use a separate Supabase project, or whether Vercel deployment protection is enough.

### Next session

Superseded on 2026-12-06 by the **Backlog** at the top of this file. Every open item from the 5 December list is there (A, B, E–J).

---

## 2. Purpose and requirements

Event Engineering is an engineering business for event structures, public art, rigging and fit-outs. The project, run by Cooper and his dad, has two parts:

1. **Public website:** rebuild the WordPress/Divi site (`eventengineering.com.au`) in Next.js, keeping its content, clean URLs, redirects, SEO and brand.
2. **Staff app at `/admin`:** log and edit jobs (the portfolio), fill in missing details and engineering tags, search past work, and run website enquiries as a sales pipeline (CRM). It has safety nets: history, undo, a 30-day bin and export.

A phone app may later call the same database functions, so business logic lives in Postgres where practical.

## 3. Architecture, stack and infrastructure

- **Next.js 16.4.6** (App Router, Cache Components, `trailingSlash`), **React 19.3**, TypeScript. Read `node_modules/next/dist/docs/` before changing framework code (see `AGENTS.md`).
- **Content:** [`lib/content/`](../lib/content) reads from Supabase when it's configured, and otherwise from JSON generated from `data/wordpress-export/` by `npm run content`. Both give the same types.
- **Supabase:**
  - Postgres with row-level security (RLS), so the database itself decides who sees what
  - sign-in by emailed link
  - Storage buckets: `media` (public) and `enquiry-files` (private)
- **Vercel:** hosting. A cron job in [`vercel.json`](../vercel.json) calls `/api/cron/purge/` daily; it needs `CRON_SECRET`.
- **Resend:** enquiry notification emails, once configured.
- **Local:**
  - `npm run dev:local` runs Supabase in Docker. `.env.local` points at **live** Supabase.
  - `npm test` uses PGlite, an in-memory Postgres.
  - Playwright browser tests run against the local stack only.
- **Accounts:** Vercel team `jonas-allen-co`, project `event-engineering-website`. GitHub `JUSTINAPP/event-engineering-website`.

## 4. Repository map

| Path | What |
| --- | --- |
| `app/(site)/` | Public pages |
| `app/admin/`, `components/admin/`, `lib/admin/` | Staff app: pages, UI, server actions and queries |
| `app/api/` | Search endpoints (`/api/search/*`) and the cron purge |
| `proxy.ts` | 404s for unknown paths, admin session refresh, and "signed out" answers for Server Actions |
| `lib/forms/` | Public enquiry and newsletter forms, uploads, validation |
| `lib/content/safe-html.ts` | HTML allowlist, used by the build cleaner and again whenever a page is shown |
| `supabase/migrations/` | The schema (see §5) |
| `scripts/` | Import, export, purge, staff, tags, local dev |
| `tests/*.test.ts`, `tests/e2e/` | Unit tests (PGlite) and browser tests (Playwright, local only) |
| `docs/` | This file, the dev log, review lists, polish screenshots, and `history/` |

## 5. Database and migration history

All 17 are applied to live (verified 2026-12-05). Migrations are additive. Some functions are redefined in later files, and **the latest file holds the current definition**.

| Migration | Adds |
| --- | --- |
| `20261203000001`–`…08` | Content tables, redirects, form submissions, term SEO, media bucket, job details and the `show_on_website` switch, fit-outs type, enquiry files bucket |
| `20261205000001_staff` | `staff` table, `is_staff()`, staff RLS on jobs and enquiries |
| `…02_safety_nets` | `audit_log` (nobody can change it), `restore_version()`, bin (`deleted_at`, `bin_first`), `export_tables()` |
| `…03_tags_clients_locations` | Engineering tags, `scale_limits`, trigger-maintained `clients` and `locations` |
| `…04_job_search` | `search_jobs()`, `similar_jobs()`, synonyms, `job_search` index |
| `…05_enquiry_pipeline` | Stages, assignment, follow-ups, `enquiry_notes`, `staff_names()`, `enquiry_numbers()` |
| `…06_enquiry_tools` | Event date and quote, templates, saved filters, staff files, `enquiry_list`, `search_enquiries()`, `jobs_for_enquiry()`, `undo_changes()` |
| `…07_edge_cases` | `request_id` (jobs, notes), restoring after links are gone, accent-insensitive search |
| `…08_enquiry_request` | `request_id` on form submissions (no duplicate enquiries on resend) |
| `…09_security_fixes` | `stamp_bin()` (database-controlled bin dates), `upload_links`, `allow_uploads()`, `unclaimed_uploads()` |

**Backups:** `backups/` is gitignored. It holds dumps from before the `02`–`08` push (14:34) and before `09` (14:55) on 5 Dec. Take a fresh one before any live migration.

## 6. Authentication and authorisation

- Sign-in is by emailed link, and public sign-up should be off. **Being signed in grants nothing:** the database lets only rows in `staff` see or change anything private.
- `/admin` always acts as the signed-in user, **never with the secret key**. Only the public forms and maintenance (the purge, scripts) use the secret key, on the server.
- Staff can't edit what customers wrote, or rewrite notes. Bin dates are stamped by the database. History can't be changed, even with the secret key.
- An expired session gets a plain-text 401 from `proxy.ts` on Server Actions, so whatever the user typed stays on screen.

## 7. Implemented functionality

All of this is in `main`. See README §Staff backend and the dev log for details.

- **Public site:** WordPress content, portfolio filters, enquiry form with drawing uploads (rate-limited, retry-safe), newsletter.
- **Jobs:** create and edit, photos, show on website, Needs details, tags, search (synonyms, accents, filters), similar jobs.
- **Safety nets:**
  - history and restore, undo
  - a 30-day bin, with a daily purge that also removes unsent uploads
  - export everything
  - warnings about unsaved changes
- **Enquiries CRM:**
  - My day, board, list (saved filters, bulk changes), numbers
  - notes, files, follow-ups, event dates, quotes
  - templates (replies are copied, never sent), similar past jobs, convert to job
- **Reliability:** conflict detection between devices and people, retry-safe saves, expired-login handling, date validation, phone layouts.

## 8. Development conventions

- Branch per task (`cooper/<topic>`), commits ending with the agent's co-author line, PRs into `main`. **Never force-push.** Merging and production deploys need Cooper's approval.
- Live database changes need **Cooper's explicit OK, after Dad's**. Show the migration, take a fresh backup, then apply. Never load TEST data or test staff into live.
- Test against local Supabase or PGlite only. For each bug: a test that fails first, then the fix.
- Plain-English commit messages and docs, suitable for Dad.

## 9. Decisions and rationale

| Date | Decision | Why |
| --- | --- | --- |
| 5 Dec | `/admin` acts as the user, with the database enforcing staff-only access | A bug in app code can't leak private data |
| 5 Dec | History via triggers into a log nobody can change; bin instead of delete; purging an enquiry erases its private history | Every change can be recovered, but customer data doesn't linger after deletion |
| 5 Dec | Search and similar jobs live in Postgres functions | The future phone app can reuse them |
| 5 Dec | Job conflicts ask the user; enquiry changes are refused only when the same field changed since the screen loaded | Nobody's work is silently overwritten |
| 5 Dec | Migrations `02`–`09` and the tags fill applied to live, with Dad's OK | Recorded approvals in the dev log |
| 5 Dec | HTML is cleaned again on render, without PostCSS | Next.js refuses to prerender anything random, and PostCSS makes random ids |
| 5 Dec | Released through cumulative PR #10, not by backporting fixes to older branches | Older branches lacked the security fixes and had incompatible schemas (reported, Codex) |
| 5 Dec | Project knowledge lives in the repository (this file) | Agent memory doesn't move between tools |
| 6 Dec | `next dev` doesn't keep Turbopack's compile cache between restarts (`experimental.turbopackFileSystemCacheForDev: false`); builds still do | In Next 16.4.6 the restored cache sent `/admin` into a reload loop after the sign-in link. Cost: a slower first compile after each restart. Revisit when upgrading Next. |

## 10. Security findings and remediation

Vercel Security Review, verified 2026-12-05:

| Findings | Issue | Status |
| --- | --- | --- |
| #1, 3, 5, 6, 10 | Anonymous uploads could fill storage | Fixed in `e248507` (#12 closed). Still open on the stale preview branches. |
| #2, 4, 7, 8 | Staff writes could put unsanitised HTML on public pages | Fixed in `e248507` (#11 closed). Stale branches. |
| #9 | Staff could backdate bin dates | Fixed in `e248507` (#13 closed). Stale branch. |
| **#14** (medium, `main`). *Fixed in PR #14 (`68fcf16`); closed by the scan of `main`.* | The purge collects job photo paths from **any text** in a job's history. A staff member could put another job's photo path in a throwaway job's title, bin it, and 30 days later the purge would delete the other job's photos. | **Open.** The code dates from `e099265` (safety nets). It was first reported on `main`, because that scan reviewed the whole release. |

**#15** (medium, found on `cooper/security-hardening`): the first #14 fix walked job sections assuming the site's shape. Staff can save any JSON, and one malformed historical version would have stopped the whole daily clean-up. Fixed in `ee0309c`: every level is checked, and anything unexpected counts as empty. Closed by the next scan.

**#14 remediation plan** (done as planned, on the branch):
- Collect photo paths only from image fields (`featured_image`, the image blocks in `sections`), never from free text.
- Before deleting a file, skip it if any other job, or any other job's history, refers to it.
- Verify with a regression test (a crafted title must not delete another job's photo), then a rescan of `main` after merging.

**Read-only audit of `main` and live Supabase, verified 2026-12-05.** Ranked; nothing fixed yet, so the fixes are proposals awaiting approval.

| # | Issue | Evidence | Severity | Proposed fix |
| --- | --- | --- | --- | --- |
| A1 | *Fixed: PR #11, merged and live (verified by `curl`).* `event-engineering-website.vercel.app` can be indexed, so it could compete with the WordPress site | `robots.txt` says `Allow: /`; there's no `X-Robots-Tag` or robots meta tag. Only the canonical link points to `www.eventengineering.com.au`, and Google treats that as a hint, not a rule. | High (business) | Send `X-Robots-Tag: noindex` when the host ends in `.vercel.app`. Keep `robots.txt` open so Google can see the header. The site stays indexable once the real domain moves. |
| A2 | *Fixed: PR #14, merged; `main` scan shows 0.* Finding #14 (above) | Vercel finding, and `lib/admin/purge.ts:12-16` | Medium; not exploitable in production today | The plan above |
| A3 | *Still open (verified 2026-12-05 evening); a dashboard change.* Live Supabase lets anyone sign up | `/auth/v1/settings` shows `disable_signup: false`. The app's own sign-in uses `shouldCreateUser: false`, but the API takes sign-ups straight from the public key. Strangers get no data (RLS checked below), but they can create accounts and get confirmation emails sent from the project. | Medium | Supabase dashboard → Authentication → turn off "Allow new users to sign up". This is a live setting, so it needs approval. |
| A4 | *Fixed (PR #14, live, verified by `curl`): nosniff, Referrer-Policy, Permissions-Policy, enforced `frame-ancestors 'none'` and `X-Frame-Options: DENY`, and a report-only CSP.* No security headers except HSTS | Production `/` sends HSTS, but no CSP, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. `next.config.ts` has no `headers()`. | Medium once `/admin` is live (clickjacking); low today | Add `frame-ancestors 'none'`/`X-Frame-Options: DENY`, `nosniff`, `strict-origin-when-cross-origin` and `Permissions-Policy` in `next.config.ts`, and a CSP in report-only mode first (pages embed iframes and inline styles). |
| A5 | *Fixed: migration `20261205000010`, on live since 2026-12-05.* Advisors: 5 trigger functions are SECURITY DEFINER and callable by `anon`/`authenticated` (`drop_unused`, `index_job`, `link_job`, `log_change`, `tidy_job`) | `supabase db advisors --type security` (WARN). All return `trigger`, and Postgres refuses to call a trigger function directly, so there's no real risk. | Low (false alarm) | A migration that revokes `EXECUTE` from `public`, `anon` and `authenticated`, to clear the warnings. |
| A6 | Advisors: `is_staff`, `export_tables`, `restore_version` and `staff_names` are SECURITY DEFINER and callable by signed-in users | Each one checks `is_staff()` itself, and `is_staff` only answers about the caller. Intended. | Info | None. Optionally revoke `is_staff` from `anon`. |
| A7 | *Fixed: `anon` writes revoked by `20261205000010`, on live.* `anon`/`authenticated` hold INSERT/UPDATE/DELETE grants on content tables (`projects`, `pages`, `news`, `media`, `tags`, `team`, `redirects`, categories) | Supabase's default grants. There's no write policy for them and no DELETE policy anywhere, so RLS blocks every write. | Low (defence in depth) | Revoke write grants from `anon`. |
| A8 | Draft job photos are in the public `media` bucket | Bucket `media` public = true. Paths contain random UUIDs, and there's no listing policy. A known decision (dev log, §1 Staff backend). | Low | Accepted. Revisit if drafts become sensitive. |
| A9 | *Fixed (PR #14):* the failing test was "the list: staff only, and notes count as activity". It compared microsecond database times as millisecond JavaScript `Date`s, so a note within a millisecond of the last change looked like no change. It now compares in the database. The bin-date clock checks are exact too. The intermittent unit test | 1 failure in 43 runs, never reproduced, test name not captured. The only wall-clock assertions are `tests/security.test.ts:29` and `:49` (database `now()` vs Node `Date.now()`, within 5 s). That's a suspect, not a proven cause. | Low | Make `npm test` record failing names (spec reporter); compare against the database's `now()` instead of the wall clock. |
| A10 | Advisors: leaked-password protection is off | Staff sign in by emailed link; there are no passwords. | Info | None needed. |

**Clean:**
- `supabase db lint` on live: no errors.
- `npm audit --omit=dev`: 0 vulnerabilities.
- RLS is on for every public table. Views use `security_invoker`. `staff` and `upload_links` have no grants and no policies, so only the service key can reach them.
- Private data (enquiries, notes, files, history, clients, locations, templates, filters, search, scale limits, synonyms) needs `is_staff()`.
- Public content shows only published, switched-on and unbinned rows.
- Storage: `enquiry-files` is private (staff read, staff insert under `staff/`). `media` is public for reading, and only staff can add under `jobs/`. There are no update or delete policies.

**Stale findings #1–#10:** they close when their branches are retired (see §14). Don't dismiss them without recording why.

## 11. Testing

- **Unit (`npm test`, PGlite):** 82 tests on `main` (verified 2026-12-05); 84 on `cooper/fix-admin-reload-loop` (verified 2026-12-06), adding `tests/dev-cache.test.ts`. `npm test` uses the spec reporter, so failing tests are named. Covers RLS, history, bin, search, CRM, edge cases and security.
- **Browser (`npm run test:e2e`, local only):** admin flows, layouts, edge cases, the enquiry form and security. 54 passed, plus 25 against a local production build (reported for `e248507`).
- **Flake, fixed (PR #14):** "the list: staff only, and notes count as activity" (§10 A9). Before: 2 failures in 63 runs. After: 0 in 40 (two sets of 20).
- **Browser:** 60/60 on `cooper/fix-admin-reload-loop` (verified 2026-12-06), adding `tests/e2e/reload-loop.spec.ts`. That test checks pages load once, but can't recreate this loop: Playwright always opens `/admin/login/` first to check the server is up.
- **Browser:** 56/56 passed against the local stack on `cooper/security-hardening` (2026-12-05). This includes a new test that a pasted photo path survives the clean-up; it failed on `main`'s purge code.

## 12. Deployment history

| When | What |
| --- | --- |
| 3 Dec | Production deploys from earlier `main` (PRs #1–#3) |
| 5 Dec, 3:25 pm | PR #10 merged (`941cb9e`) and deployed to production. Vercel build passed; Security Review reported #14. |
| 5 Dec, 5:39 pm | PR #12 (knowledge base, docs only) merged (`50c653d`). Production deployment Ready. |
| 5 Dec, 5:40 pm | PR #11 (noindex) merged (`dd8d609`). Production deployment Ready; `x-robots-tag: noindex` confirmed. |
| 5 Dec, 6:05 pm | **Smoke test** (read-only, verified): all 162 sitemap URLs return 200; 8 redirects reach their targets in one hop; unknown pages, `/admin/` and `/api/cron/purge/` return 404. Five key pages had no console errors or broken images. `/project/vivid-2025/` scrolls 22 px sideways (known, §13). Not testable in production: sign-in, `/admin` and forms, because no environment variables are set. |
| 5 Dec, ~6:15 pm | PR #13 (docs) merged (`075c2e9`). PR #14 (security hardening) merged (`68fcf16`); production deployment Ready, new headers confirmed by `curl`. |
| 5 Dec, 6:20 pm | Live database: backup `backups/live-2026-12-05-1816-*`, then migration `20261205000010` applied with Cooper's approval. Live has 18 of 18. |

## 13. Known bugs, edge cases and technical debt

- **Bugs:**
  - Public pages scroll sideways a little: about 47 px on a 375 px phone and 22 px on desktop. The cause is the carousel's off-screen "next" arrow, plus one image on phones (`app/globals.css` `.carousel__arrow`). Reported 2026-12-05; it predates this release.
  - ~~The intermittent unit test~~ Fixed in PR #14 (§10 A9).
  - ~~`/admin` reload loop in `npm run dev:local`~~ Fixed on `cooper/fix-admin-reload-loop` (§9, 6 Dec). Local development only.
  - **In development only, the report-only CSP floods the browser console**: about 90–150 "unsafe-eval" messages per page load, because `next dev` uses `eval`. Next forwards each one to the dev server's log. It isn't harmful and wasn't the loop's cause, but it buries real errors. Fix when enforcing the CSP: allow `'unsafe-eval'` in development only. Reported 2026-12-06.
- **Limits:**
  - Searching only symbols or emoji lists every job.
  - Staff can't clear an event date the customer gave.
  - The public forms have no rate limit beyond the upload quota and the honeypot.
  - Enquiry screens load the newest 1,000 only.
  - New jobs have no service-page categories.
- **Technical debt:**
  - README §Supabase still says "Not set up yet", and the opening of `docs/dev-log.md` predates the live migrations.
  - `restore_version`/`protect_table` are redefined across three migrations.
  - The e2e sign-in setup assumes port 3000.
  - On Cooper's Mac, an empty `~/package-lock.json` (no packages) makes `next dev` warn about lockfiles. Next ignores it and still uses the project folder as the root (verified 2026-12-06 with Next's own `findRootDirAndLockFiles`). Deleting that file would silence the warning; it's outside the repository.
- **Phone-app contract:** save, update and restore calls must pass request ids and the values the screen showed (see `AGENTS.md`).

## 14. Outstanding issues and risks

See §1 "Next session" for the ordered list. Done today and no longer outstanding:
- finding #14 (merged)
- migration `20261205000010` (on live)
- noindex
- security headers
- the flaky test
- repository clean-up

## 15. Roadmap

Priority order. Nothing here is agreed until Cooper (and Dad, for live changes) approve it.

1. **Release `/admin` on production:** environment variables, `CRON_SECRET` for Production, Auth settings, staff, then smoke tests (§1 Next session 1–3).
2. **Previews and live data:** a separate preview database, or protection (§1 note).
3. **CSP:** review the reports, then enforce it, ideally with nonces.
4. **Bugs and hygiene:** public-site sideways scroll; stale README; the stale Vercel findings.
5. **Usability or features:** the known limits in §13, the domain switch, the phone app.

## 16. References

- **PRs:** #4–#8 and #10 merged into `main`. #9 is open and redundant.
- **Key commits:**
  - `e099265`: safety nets
  - `39d1b1f`: edge cases
  - `f8defa8`: no duplicate enquiries
  - `e248507`: security fixes
  - `941cb9e`: release merge
- **Security review:** https://github.com/JUSTINAPP/event-engineering-website/runs/145543779315. CLI: `npx vercel@latest security vulnerabilities --scope jonas-allen-co --repository JUSTINAPP/event-engineering-website --git-branch main`.
- **History:** [`docs/dev-log.md`](dev-log.md), [`docs/history/2026-12-05-codex-handoff.md`](history/2026-12-05-codex-handoff.md).
