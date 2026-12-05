<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Shared knowledge base (read first)

The project's memory lives in this repository, not in any agent's chat history. Claude Code reads this file through `CLAUDE.md`, and Codex reads it directly.

1. **At the start of every meaningful session**, read `docs/PROJECT_PROGRESS.md` §1 (current checkpoint). Read other sections only when the task needs them.
2. **Verify before acting.** Check `git status`, the branch, and whatever external state the task depends on (GitHub, Vercel, Supabase). Dated notes can be stale.
3. **Look only at relevant files.** Don't re-review finished work or replay old transcripts without a reason.
4. **After meaningful work:**
   - Replace `PROJECT_PROGRESS.md` §1 with the new state, and update any other section the work changed.
   - Add a dated entry to `docs/dev-log.md`: objective, work done, decisions and why, files or systems affected, tests and results, commits and PRs, open issues, next action.
   - Commit these docs with the work they describe.
5. **Label facts:** "Verified (date)" for checked now, "Reported" for from an earlier session. Never present an assumption as verified.
6. **Preserve history.** Don't delete earlier decisions or log entries; mark them superseded. `HANDOFF.md` is only a mid-task checkpoint that points to the knowledge base, never a second source of truth.
7. **The repository is public.** Never commit credentials, environment values, project refs, sign-in links, backups, or customer or enquiry data.

## Project context and continuity

- Read `docs/PROJECT_PROGRESS.md` (above), then `README.md` and `docs/dev-log.md` for implementation details. Codex's 5 December recovery handoff is archived in `docs/history/`. Recheck Git and external state before acting on dated notes.
- This is Event Engineering's WordPress/Divi rebuild: Next.js App Router, TypeScript, Supabase and Vercel, with a public website and staff jobs/enquiries backend at `/admin`. Preserve the existing public site's content, clean URLs, redirects and brand.
- Keep the generated Next.js instructions above intact. The installed version at handoff is Next.js 16.4.6 / React 19.3.0, with Cache Components enabled; consult the installed docs before changing framework code.
- Continue the existing work; do not rebuild features already present. `cooper/edge-cases` was merged into `main` (PR #10, 5 December 2026); start new work from `main` on a new branch. Check the current branch and working tree before edits and preserve unrelated changes.

## Live systems, privacy and approvals

- Do not apply live database migrations, run live data-changing scripts, merge PRs, or deploy to production without Cooper's explicit approval. Dad approves live changes through Cooper. Historical approval applies only to the specific completed operation, not future changes.
- Treat `.env.local` as pointing at the live Supabase database. Ordinary scripts can load it, including content/build scripts. Do not use plain `npm run dev` for testing. Do not run imports, tag fills, staff creation, image migration, purge, or seed scripts against live as a setup step.
- Use additive migrations. Before an approved live migration, show the exact migration, take a fresh schema/data backup into gitignored `backups/`, and verify the target and missing migration list. Do not reapply migrations just because an old note says they are pending.
- Test only against local Supabase or the in-memory database, using clearly marked TEST/E2E data and example.com emails. Send no real emails. Check Docker is installed before using the local stack; if missing, explain what is needed.
- Never transfer credentials, environment values, CLI login tokens, magic/sign-in links, session cookies, private enquiry contents, or database dumps into instructions, handoffs, commits or PRs. Keep `.env.local`, backups, exports and test authentication state ignored. Read transcript evidence selectively; do not copy raw transcripts.

## Local development and verification

- `npm run dev:local` starts local Supabase in Docker, applies local migrations, imports public content if empty, creates local test users and runs Next with local environment overrides and email disabled. It prints a temporary sign-in link: do not persist it in documentation.
- Verify an existing server's database before reusing it. Do not kill unidentified processes. Playwright can reuse an existing server; retain its local-database guard. Stale servers caused misleading failures in earlier sessions.
- `npm test` uses PGlite and applies the migrations in memory; it does not need live credentials. `npm run lint` and `npm run typecheck` are the other lightweight checks.
- `npm run test:e2e` uses the local stack. For a production build, explicitly supply local Supabase environment values and disable Resend; `dev:local` does not change the parent shell's environment. Never print those values. Avoid sharing `.next` between a running dev server and a build; use an isolated directory if needed.
- Run checks appropriate to the change. For security/data-loss fixes, reproduce the failure and keep regression coverage. Distinguish newly run checks from historical transcript results; do not claim a fresh browser run or zero security findings without evidence.

## Architecture and invariants

- `lib/content/` is the content boundary: Supabase when configured, otherwise generated JSON from `data/wordpress-export/`. Both sources use the same types. `data/content/` is generated and ignored. Preserve the WordPress/Divi conversion and public layout when editing content code.
- Public pages live in `app/(site)`; staff UI in `app/admin`, `components/admin`, and `lib/admin`. Use `PageHead`, `Empty`, `Dialog`, existing CSS tokens and keyboard shortcuts for consistent admin UI. Keep desktop and phone layouts usable.
- Authentication alone does not grant staff access: enforce membership in `staff` with database RLS. `/admin` acts as the signed-in user, not the service/secret key. Keep privileged public form and maintenance operations server-side and separately authorised.
- A public job must be published, switched on for the website and not binned. New jobs and enquiry-to-job conversions start off the website. Conversion must not copy the customer's private message into public content.
- Preserve history, undo, 30-day bin recovery, export and optimistic concurrency. New staff-editable tables need `protect_table()` and an entry in `lib/admin/records.ts`. Purging an enquiry erases its private history, retaining only who binned it and when. Do not bypass the database's bin-date stamps.
- Preserve request IDs for retry-safe jobs, notes and public enquiries, and expected/original values for conflict detection. Phone-app callers must follow these contracts too.
- Staff cannot rewrite customer submissions or notes. CRM replies are copied to the user's email client, never sent by the CRM. Quote values exclude GST; dates are interpreted in Australia/Sydney. Spam belongs in the bin, not Lost.
- Keep search and similar-job logic in database functions for future phone-app reuse. `scale_limits` is the source of truth for size thresholds. Client/location lists are trigger-maintained; review uncertain client names and inferred suburbs rather than guessing.
- Sanitize raw HTML at rendering as well as import/build time. `lib/content/safe-html.ts` shares allowlists with the build cleaner but deliberately avoids PostCSS at render time: its random IDs previously broke prerendering. Preserve permitted styling without reintroducing randomness or unsafe HTML.
- Upload limits and orphan cleanup depend on migration `20261205000009`; scheduled cleanup also requires the Vercel cron and `CRON_SECRET`. Do not mistake the upload limit for general form rate limiting or assume a successful deployment status means a clean security scan.

## Communication

- Explain findings, changes and PR descriptions in plain English suitable for Dad, with concrete validation and remaining work. For substantial new features or audits, establish the plan/findings before implementing; routine authorised work does not need repeated approval.
- Keep handoff facts dated and distinguish code committed/pushed, PR open/merged, database applied, preview deployed, production deployed, and security scan completed. These are separate states.
