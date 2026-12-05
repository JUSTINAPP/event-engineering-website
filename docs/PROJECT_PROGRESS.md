# Event Engineering: project knowledge base

The single source of truth for any agent or person working on this repository (Claude Code, Codex, ChatGPT, Claude). Read **§1 Current checkpoint** at the start of every session.

- **Keep §1 short and current.** Replace it, don't append to it.
- **Detailed history** goes in [`docs/dev-log.md`](dev-log.md): one dated entry per meaningful task.
- **How to build and run things** is in [`README.md`](../README.md).
- **Agent rules** are in [`AGENTS.md`](../AGENTS.md), which `CLAUDE.md` imports.

**Labels used here:**
- **Verified (date):** checked directly at that time.
- **Reported:** taken from an earlier session or another agent, not re-checked.

**This repository is public on GitHub** (verified 2026-12-05: its API answers without a login). Never commit credentials, environment values, project refs, sign-in links, database dumps, or customer or enquiry data.

---

## 1. Current checkpoint

*Updated 2026-12-05 6:30 pm AEDT by Claude Code, after the security work and repository clean-up.*

| Area | State | Evidence |
| --- | --- | --- |
| `main` | `dd8d609`: PR #12 (this knowledge base) and PR #11 (noindex), merged on top of PR #10. | Verified 2026-12-05: `git log origin/main` |
| Branches | Remote: only `main` and `cooper/security-hardening`. The 11 merged `cooper/*` branches were deleted, on GitHub and locally. | Verified 2026-12-05: `git branch -r`, `git merge-base --is-ancestor` |
| Pull requests | #1–#8 and #10–#12 merged. #9 closed as redundant. **`cooper/security-hardening` is pushed with no PR yet** (Cooper asked to stop at the migration). | Verified 2026-12-05: `gh pr list` |
| Production | `https://event-engineering-website.vercel.app`, deployed from `dd8d609` (Ready). It sends `X-Robots-Tag: noindex`. **No environment variables are set**, so the site comes from the bundled WordPress export, `/admin` returns 404, the enquiry form is switched off, and the clean-up can't run. | Verified 2026-12-05: `vercel ls`, `curl`, browser smoke test (§12) |
| Public domain | `eventengineering.com.au` still serves the old WordPress site. | Verified 2026-12-05 |
| Live Supabase | All 17 migrations through `20261205000009` are applied. **`20261205000010_tighten_grants.sql` (on `cooper/security-hardening`) isn't**, and needs approval. Sign-ups are still open (§10 A3). | Verified 2026-12-05: read-only queries; nothing applied |
| Security | `main`: **#14 is still open**, so the "Vercel Security Review" check fails there. Its fix is on `cooper/security-hardening`, whose scan shows **0 open findings**. That scan also found #15, a bug in the first fix, now fixed and closed. Stale findings #1–#10 belonged to the deleted branches. | Verified 2026-12-05: `vercel security vulnerabilities list` per branch |
| Tests | On `cooper/security-hardening`: unit tests passed 82/82 in 20 of 20 runs. The flaky test was found and fixed (§11). Browser tests passed 56/56 locally, and lint, typecheck and the build pass. `main` itself still has the flaky test until that branch merges. | Verified 2026-12-05 |

**Blockers:**
- Main's scan can't show 0 until `cooper/security-hardening` is merged (needs "merge it").
- Applying migration `20261205000010` to live needs approval, a fresh backup, and Dad's OK.
- Turning off Supabase sign-ups (A3) is a dashboard change for Cooper or Dad.
- `/admin` in production needs Vercel environment variables, Supabase Auth settings and staff invitations, all with approval.

**Next action:** Cooper reviews `cooper/security-hardening` and migration `20261205000010`. Then a PR, "merge it", a rescan of `main` (expect 0), and, if approved, the migration on live.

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

## 10. Security findings and remediation

Vercel Security Review, verified 2026-12-05:

| Findings | Issue | Status |
| --- | --- | --- |
| #1, 3, 5, 6, 10 | Anonymous uploads could fill storage | Fixed in `e248507` (#12 closed). Still open on the stale preview branches. |
| #2, 4, 7, 8 | Staff writes could put unsanitised HTML on public pages | Fixed in `e248507` (#11 closed). Stale branches. |
| #9 | Staff could backdate bin dates | Fixed in `e248507` (#13 closed). Stale branch. |
| **#14** (medium, `main`). *Fixed on `cooper/security-hardening` (`0797706`, `ee0309c`), not merged yet.* | The purge collects job photo paths from **any text** in a job's history. A staff member could put another job's photo path in a throwaway job's title, bin it, and 30 days later the purge would delete the other job's photos. | **Open.** The code dates from `e099265` (safety nets). It was first reported on `main`, because that scan reviewed the whole release. |

**#15** (medium, found on `cooper/security-hardening`): the first #14 fix walked job sections assuming the site's shape. Staff can save any JSON, and one malformed historical version would have stopped the whole daily clean-up. Fixed in `ee0309c`: every level is checked, and anything unexpected counts as empty. Closed by the next scan.

**#14 remediation plan** (done as planned, on the branch):
- Collect photo paths only from image fields (`featured_image`, the image blocks in `sections`), never from free text.
- Before deleting a file, skip it if any other job, or any other job's history, refers to it.
- Verify with a regression test (a crafted title must not delete another job's photo), then a rescan of `main` after merging.

**Read-only audit of `main` and live Supabase, verified 2026-12-05.** Ranked; nothing fixed yet, so the fixes are proposals awaiting approval.

| # | Issue | Evidence | Severity | Proposed fix |
| --- | --- | --- | --- | --- |
| A1 | *Fixed: PR #11, merged and live (verified by `curl`).* `event-engineering-website.vercel.app` can be indexed, so it could compete with the WordPress site | `robots.txt` says `Allow: /`; there's no `X-Robots-Tag` or robots meta tag. Only the canonical link points to `www.eventengineering.com.au`, and Google treats that as a hint, not a rule. | High (business) | Send `X-Robots-Tag: noindex` when the host ends in `.vercel.app`. Keep `robots.txt` open so Google can see the header. The site stays indexable once the real domain moves. |
| A2 | *Fixed on `cooper/security-hardening`.* Finding #14 (above) | Vercel finding, and `lib/admin/purge.ts:12-16` | Medium; not exploitable in production today | The plan above |
| A3 | *Still open; a dashboard change.* Live Supabase lets anyone sign up | `/auth/v1/settings` shows `disable_signup: false`. The app's own sign-in uses `shouldCreateUser: false`, but the API takes sign-ups straight from the public key. Strangers get no data (RLS checked below), but they can create accounts and get confirmation emails sent from the project. | Medium | Supabase dashboard → Authentication → turn off "Allow new users to sign up". This is a live setting, so it needs approval. |
| A4 | *Fixed on `cooper/security-hardening`: nosniff, Referrer-Policy, Permissions-Policy, enforced `frame-ancestors 'none'` and `X-Frame-Options: DENY`, and a report-only CSP.* No security headers except HSTS | Production `/` sends HSTS, but no CSP, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`. `next.config.ts` has no `headers()`. | Medium once `/admin` is live (clickjacking); low today | Add `frame-ancestors 'none'`/`X-Frame-Options: DENY`, `nosniff`, `strict-origin-when-cross-origin` and `Permissions-Policy` in `next.config.ts`, and a CSP in report-only mode first (pages embed iframes and inline styles). |
| A5 | *Fixed in migration `20261205000010` on the branch; not on live.* Advisors: 5 trigger functions are SECURITY DEFINER and callable by `anon`/`authenticated` (`drop_unused`, `index_job`, `link_job`, `log_change`, `tidy_job`) | `supabase db advisors --type security` (WARN). All return `trigger`, and Postgres refuses to call a trigger function directly, so there's no real risk. | Low (false alarm) | A migration that revokes `EXECUTE` from `public`, `anon` and `authenticated`, to clear the warnings. |
| A6 | Advisors: `is_staff`, `export_tables`, `restore_version` and `staff_names` are SECURITY DEFINER and callable by signed-in users | Each one checks `is_staff()` itself, and `is_staff` only answers about the caller. Intended. | Info | None. Optionally revoke `is_staff` from `anon`. |
| A7 | *`anon` writes revoked in migration `20261205000010`; not on live.* `anon`/`authenticated` hold INSERT/UPDATE/DELETE grants on content tables (`projects`, `pages`, `news`, `media`, `tags`, `team`, `redirects`, categories) | Supabase's default grants. There's no write policy for them and no DELETE policy anywhere, so RLS blocks every write. | Low (defence in depth) | Revoke write grants from `anon`. |
| A8 | Draft job photos are in the public `media` bucket | Bucket `media` public = true. Paths contain random UUIDs, and there's no listing policy. A known decision (dev log, §1 Staff backend). | Low | Accepted. Revisit if drafts become sensitive. |
| A9 | *Fixed on the branch:* the failing test was "the list: staff only, and notes count as activity". It compared microsecond database times as millisecond JavaScript `Date`s, so a note within a millisecond of the last change looked like no change. It now compares in the database. The bin-date clock checks are exact too. The intermittent unit test | 1 failure in 43 runs, never reproduced, test name not captured. The only wall-clock assertions are `tests/security.test.ts:29` and `:49` (database `now()` vs Node `Date.now()`, within 5 s). That's a suspect, not a proven cause. | Low | Make `npm test` record failing names (spec reporter); compare against the database's `now()` instead of the wall clock. |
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

- **Unit (`npm test`, PGlite):** 76 tests on `main`, 82 on `cooper/security-hardening` (verified 2026-12-05). `npm test` uses the spec reporter, so failing tests are named. Covers RLS, history, bin, search, CRM, edge cases and security.
- **Browser (`npm run test:e2e`, local only):** admin flows, layouts, edge cases, the enquiry form and security. 54 passed, plus 25 against a local production build (reported for `e248507`).
- **Flake, fixed on `cooper/security-hardening`:** "the list: staff only, and notes count as activity" (§10 A9). Before: 2 failures in 63 runs. After: 0 in 40 (two sets of 20).
- **Browser:** 56/56 passed against the local stack on `cooper/security-hardening` (2026-12-05). This includes a new test that a pasted photo path survives the clean-up; it failed on `main`'s purge code.

## 12. Deployment history

| When | What |
| --- | --- |
| 3 Dec | Production deploys from earlier `main` (PRs #1–#3) |
| 5 Dec, 3:25 pm | PR #10 merged (`941cb9e`) and deployed to production. Vercel build passed; Security Review reported #14. |
| 5 Dec, 5:39 pm | PR #12 (knowledge base, docs only) merged (`50c653d`). Production deployment Ready. |
| 5 Dec, 5:40 pm | PR #11 (noindex) merged (`dd8d609`). Production deployment Ready; `x-robots-tag: noindex` confirmed. |
| 5 Dec, 6:20 pm | **Smoke test** (read-only, verified): all 162 sitemap URLs return 200; 8 redirects reach their targets in one hop; unknown pages, `/admin/` and `/api/cron/purge/` return 404. Five key pages had no console errors or broken images. `/project/vivid-2025/` scrolls 22 px sideways (known, §13). Not testable in production: sign-in, `/admin` and forms, because no environment variables are set. |

## 13. Known bugs, edge cases and technical debt

- **Bugs:**
  - Public pages scroll sideways a little: about 47 px on a 375 px phone and 22 px on desktop. The cause is the carousel's off-screen "next" arrow, plus one image on phones (`app/globals.css` `.carousel__arrow`). Reported 2026-12-05; it predates this release.
  - The intermittent unit test (§10 A9): fixed on `cooper/security-hardening`, not merged yet.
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
- **Phone-app contract:** save, update and restore calls must pass request ids and the values the screen showed (see `AGENTS.md`).

## 14. Outstanding issues and risks

1. **`cooper/security-hardening` isn't merged.** It fixes #14, #15, A4, A5, A7 and A9. Until it merges, `main`'s security check fails on #14.
2. **Migration `20261205000010_tighten_grants.sql` isn't on live.** It needs approval, a fresh backup and Dad's OK. Until it's applied, the advisors' warnings and the unneeded visitor write grants stay on live (both harmless, because RLS blocks the writes).
3. **Supabase sign-ups are open on live (A3).** Turn them off in the dashboard before production gets the database.
4. **Production `/admin` is switched off.** Turning it on needs:
   - Vercel environment variables (Supabase URL and keys, `CRON_SECRET`, Resend)
   - Supabase Auth settings: sign-up off, redirect URLs including the production domain
   - staff invitations
   - an admin smoke test in production

   All of these need approval.
5. **The CSP is report-only.** Before enforcing it, check the browser console on public pages and `/admin` for anything it would block. It has no reporting endpoint yet.
6. ~~Repository clean-up~~ Done 2026-12-05: PR #9 closed, and 11 merged branches deleted on GitHub and locally.
7. Switching the domain from WordPress to Vercel is unplanned.
8. Trigger functions added by future migrations get the default grants back. The test "trigger functions can't be called through the API" will fail until they're revoked too.

## 15. Roadmap

Priority order. Items 1–3 are proposed and await approval; the rest are to be agreed.

1. **Merge `cooper/security-hardening`** (PR, "merge it"), then rescan `main` and expect 0 open findings.
2. **Live database:** apply `20261205000010` (approval, backup, Dad's OK). **Turn off sign-ups** in the dashboard.
3. **Release:** a plan to switch on `/admin` in production (environment variables, auth settings, cron, staff), then smoke tests.
4. **CSP:** review the report-only violations, then enforce it, ideally with nonces instead of `'unsafe-inline'`.
5. **Bugs:** public-site sideways scroll (22 px on `/project/vivid-2025/` on desktop).
6. **Hygiene:** fix the stale README §Supabase and the opening of the dev log.
7. **Usability or features:** the known limits in §13, the domain switch, the phone app. To be agreed with Cooper and Dad.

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
