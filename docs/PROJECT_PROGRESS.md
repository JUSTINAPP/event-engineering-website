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

*Updated 2026-12-05 17:10 AEDT by Claude Code.*

| Area | State | Evidence |
| --- | --- | --- |
| `main` | `941cb9e`, the merge of PR #10 (5 Dec, 3:25 pm). Its files are identical to `e248507`. | Verified 2026-12-05: `git diff e248507 main` is empty |
| Branches | Every `cooper/*` branch is fully contained in `main`. | Verified 2026-12-05: `git merge-base --is-ancestor` |
| Pull requests | #1–#8 and #10 merged. **#9 is still open** (base `cooper/enquiries-crm`), but all its commits are in `main`, so it's redundant. | Verified 2026-12-05: GitHub API |
| Production | `https://event-engineering-website.vercel.app`, built from `main` at 3:25 pm. **No environment variables are set**, so production serves the public site from the bundled WordPress export, `/admin` is "not found", the enquiry form shows "isn't switched on yet", and the daily clean-up can't run. | Verified 2026-12-05: `vercel inspect`, `vercel env ls`, HTTP checks |
| Public domain | `eventengineering.com.au` still serves the old WordPress site. | Verified 2026-12-05: response headers |
| Live Supabase | All 17 repository migrations are applied, and nothing else. It's used only by local scripts (`.env.local`), not by production. | Verified 2026-12-05: `supabase migration list`, read-only |
| Security | 1 open finding on `main`: **#14**, a medium "bin clean-up can delete another job's photos". It can't be exploited in production today: there's no database connection, no staff access and no clean-up job. #1–#10 are stale findings on old preview branches. #11–#13 are closed. | Verified 2026-12-05: `vercel security vulnerabilities` |
| Tests | Unit: 73/73 passed in 22 of 23 runs (15 in a row in a dedicated loop). The **1 intermittent failure** came in a run alongside other commands; which test failed wasn't captured. Lint and typecheck pass. Browser tests and a production build weren't re-run (last passed on `e248507`, reported). | Verified 2026-12-05 |

**Blockers:**
- Fix finding #14 before production gets database access or the clean-up job.
- `/admin` in production needs Vercel environment variables, Supabase Auth settings and staff invitations. All need Cooper's (and Dad's) approval.

**Next action:** fix finding #14 on a new branch, with a regression test (see §15).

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
| **#14** (medium, `main`) | The purge collects job photo paths from **any text** in a job's history. A staff member could put another job's photo path in a throwaway job's title, bin it, and 30 days later the purge would delete the other job's photos. | **Open.** The code dates from `e099265` (safety nets). It was first reported on `main`, because that scan reviewed the whole release. |

**#14 remediation plan:**
- Collect photo paths only from image fields (`featured_image`, the image blocks in `sections`), never from free text.
- Before deleting a file, skip it if any other job, or any other job's history, refers to it.
- Verify with a regression test (a crafted title must not delete another job's photo), then a rescan of `main` after merging.

**Stale findings #1–#10:** they close when their branches are retired (see §14). Don't dismiss them without recording why.

## 11. Testing

- **Unit (`npm test`, PGlite):** 73 tests (verified 2026-12-05). Covers RLS, history, bin, search, CRM, edge cases and security.
- **Browser (`npm run test:e2e`, local only):** admin flows, layouts, edge cases, the enquiry form and security. 54 passed, plus 25 against a local production build (reported for `e248507`).
- **Known flake:** one unit test failed once in 8 runs on 2026-12-05, and hasn't been identified yet. See §13.

## 12. Deployment history

| When | What |
| --- | --- |
| 3 Dec | Production deploys from earlier `main` (PRs #1–#3) |
| 5 Dec, 3:25 pm | PR #10 merged (`941cb9e`) and deployed to production. Vercel build passed; Security Review reported #14. |

## 13. Known bugs, edge cases and technical debt

- **Bugs:**
  - Public pages scroll sideways a little: about 47 px on a 375 px phone and 22 px on desktop. The cause is the carousel's off-screen "next" arrow, plus one image on phones (`app/globals.css` `.carousel__arrow`). Reported 2026-12-05; it predates this release.
  - The intermittent unit test.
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

1. Finding #14. Fix it before giving production database access or the cron job.
2. Production `/admin` is switched off. Turning it on needs:
   - Vercel environment variables (Supabase URL and keys, `CRON_SECRET`, Resend)
   - Supabase Auth settings: sign-up off, redirect URLs including the production domain
   - staff invitations
   - an admin smoke test in production

   All of these need approval.
3. **Repository clean-up (recommended, not done):**
   - Close PR #9 as superseded by #10.
   - After that, delete the merged remote branches: `project-finder-data`, `staff-backend`, `safety-nets`, `job-tags-search`, `enquiries-crm`, `admin-polish`, `edge-cases`, `content-inventory`, `nextjs-site`. This also retires stale findings #1–#10.
   - Delete the local `cooper/connect-supabase`.
4. Switching the domain from WordPress to Vercel is unplanned.
5. The intermittent unit test.

## 15. Roadmap

Priority order. Nothing beyond item 1 is agreed.

1. **Security:** fix finding #14, with a regression test.
2. **Release:** a plan to switch on `/admin` in production (environment variables, auth settings, cron, staff), then smoke tests.
3. **Reliability:** find and fix the intermittent unit test.
4. **Hygiene:** close PR #9 and delete merged branches (with approval); fix the stale README and dev-log statements.
5. **Bugs:** public-site sideways scroll.
6. **Usability or features:** the known limits in §13, the domain switch, the phone app. To be agreed with Cooper and Dad.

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
