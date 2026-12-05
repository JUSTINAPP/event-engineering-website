> **Historical snapshot, superseded.** Codex wrote this handoff on 5 December 2026, before PR #10 was merged. It is kept word for word as evidence of the recovery. Several statements are now out of date (for example the open PRs, `main` at `673759d`, and the unverified security scan). The current state is in [`docs/PROJECT_PROGRESS.md`](../PROJECT_PROGRESS.md). The only edit: the macOS username in two local folder names is replaced with `<user>`, because the repository is public.

# Event Engineering handoff

Recovered by Codex on **5 December 2026 (Australia/Sydney)**. This is a dated snapshot, not approval to operate on live systems. Existing Next.js instructions in `AGENTS.md` have been preserved and project-specific instructions appended.

## Project and completed work

The project rebuilds Event Engineering's WordPress/Divi website in Next.js 16.4.6, React 19.3.0 and TypeScript, backed by Supabase and hosted through Vercel. The public site preserves WordPress content, URLs, redirects, design and SEO. `lib/content/` selects Supabase or generated JSON through a shared model. Raw exports are in `data/wordpress-export/`; generated files in `data/content/` are ignored.

The cumulative branch also contains a substantial staff application at `/admin`: invite-only magic-link login backed by staff RLS, job creation/editing and visibility, missing-details work, engineering tags and database search, history/undo/bin/export, and an enquiries CRM with board/list, follow-ups, quotes, templates, notes, private files, similar jobs and conversion to draft jobs. Desktop/phone polish and regression tests are implemented. See `docs/dev-log.md` and `docs/admin-polish/` rather than rebuilding them.

The public enquiry form supports private direct-to-storage uploads, validation, a honeypot, and retry deduplication. Resend notifications require separate configuration; CRM reply templates only copy replies. Default local development disables outgoing email.

## Exact stopping point

- Initial working tree: **clean** on `cooper/edge-cases`.
- HEAD: **`e248507c8472cfd43878b3bfe34c7569470acee2`**, “Fix the three problems Vercel's security review found”. This is one commit containing three fixes, not three separate commits.
- Local tracking ref and GitHub PR #10 both point to that SHA, independently confirming the push.
- `main` and the live GitHub PR base are `673759d9509a6c9c9d82a172e317c07a5d6d9d37`, the merge of PR #3. The active branch is 16 commits ahead of this base.
- Claude's final successful tool result was the lint/commit/push at **3:04:38 pm Sydney time on 5 December**. The next message was the usage-limit notice. No uncommitted implementation was left behind.
- The requested **post-fix Vercel Security Review check was not executed in the recovered transcript**. Zero findings is not verified. This is the outstanding final step from Claude's security-fix task.
- GitHub currently reports a successful **Vercel** status for `e248507`. That is not a Security Review result and does not establish a production deployment.

Recent commits, newest first:

| Commit | Work |
| --- | --- |
| `e248507` | Three security fixes, migration 00009, tests and documentation |
| `708a78e` | Ignore private backups; match tag-review title to live |
| `f8defa8` | Deduplicate public enquiry submissions and notifications; migration 00008 |
| `9df3ab5` | Dev log |
| `39d1b1f` | Concurrency, retries, expired sessions, dates, search and other edge cases; migration 00007 |

## Security fixes verified in the current source

1. **Upload quotas and cleanup.** `lib/forms/actions.ts` calls `allow_uploads()` before issuing signed upload links. Limits in `lib/forms/files.ts` are 15 files per visitor and 200 globally in a rolling 24 hours. The visitor identifier is an HMAC of the IP; raw IPs are not stored in the counter. The database serialises quota checks with an advisory transaction lock. `unclaimed_uploads()` finds private files older than one day with no enquiry or staff attachment reference (up to 1,000 per call); `lib/admin/purge.ts` removes them and counter records older than two days. Cleanup is wired to the existing daily cron. General submission rate limiting remains absent. Missing-RPC error `PGRST202` deliberately permits uploads for backwards compatibility, so the migration matters.
2. **Raw HTML sanitisation on render.** `components/Blocks.tsx` calls `safeHtml()` from `lib/content/safe-html.ts`; import/build cleaning shares its allowlists. Runtime inline-style filtering avoids PostCSS's random IDs, which caused a failed prerender before Claude corrected it. Do not restore that failing implementation. Claude compared the generated content and 520 HTML blocks and reported no content change.
3. **Database-controlled bin dates.** Migration `20261205000009_security_fixes.sql` adds `stamp_bin()` to the seven protected tables and future `protect_table()` calls. Near-current client timestamps (within one hour) are replaced with database time; invented older/future timestamps are rejected. Binning an already-binned row preserves its original date. Restoring a previously binned version after unbinning stamps a new recovery period.

Coverage lives in `tests/security.test.ts` and `tests/e2e/security.spec.ts`, alongside the earlier suites. These fixes exist and their in-memory regressions pass; no fresh full security audit was performed during this recovery.

## Branches and PRs: verified on GitHub during recovery

These are cumulative dependent branches, all still open/unmerged. The actual PR bases differ from the intended conceptual chain; do not assume every PR targets its predecessor or change bases/merge without approval.

| PR | Branch | Head | Actual base |
| --- | --- | --- | --- |
| [#4](https://github.com/JUSTINAPP/event-engineering-website/pull/4) | `cooper/project-finder-data` | `aeae3ed` | `main` |
| [#5](https://github.com/JUSTINAPP/event-engineering-website/pull/5) | `cooper/staff-backend` | `04f85ee` | `main` |
| [#6](https://github.com/JUSTINAPP/event-engineering-website/pull/6) | `cooper/safety-nets` | `e099265` | `main` |
| [#7](https://github.com/JUSTINAPP/event-engineering-website/pull/7) | `cooper/job-tags-search` | `078d379` | `main` |
| [#8](https://github.com/JUSTINAPP/event-engineering-website/pull/8) | `cooper/enquiries-crm` | `5e4cc74` | `main` |
| [#9](https://github.com/JUSTINAPP/event-engineering-website/pull/9) | `cooper/admin-polish` | `f733037` | `cooper/enquiries-crm` |
| [#10](https://github.com/JUSTINAPP/event-engineering-website/pull/10) | `cooper/edge-cases` | `e248507` | `main` |

Review/dependency order is #4 through #10. Earlier branches do not contain the final security commit, so their findings/previews can remain vulnerable. Consider this when reviewing any eventual staged merge/deployment plan. No PR was edited, merged or opened during recovery. PR #10's description still predates the three security fixes and quotes older test counts.

Older branches `cooper/content-inventory` and `cooper/nextjs-site` remain on GitHub; their work was merged via PRs #1/#2. Local `cooper/connect-supabase` tracks a deleted remote branch; its work was merged via #3.

## Live database: recovered evidence, not freshly queried

**Do not reapply these migrations based on older notes.** This recovery did not connect to or modify the live database. The following is established by the recorded tool results, rather than a new live-schema inspection:

- Migration `20261205000001` was already live.
- At about 2:35–2:39 pm on 5 December, Cooper confirmed **“Yes, Dad has OK'd it”** for migrations `20261205000002` through `20261205000008` and the tags fill. Claude recorded applying them and filling 92 of 98 jobs. Staff should still verify inferred suburbs and uncertain client identities.
- At **2:58:19 pm**, Cooper explicitly answered **“Yes, apply it to live”** for migration `20261205000009`, after its presentation and a fresh backup. The CLI output records applying only that migration and then **“missing on live: none”**.
- Claude's post-migration read-only verification found seven `stamp_bin` triggers, the upload table/functions, denied anonymous access to those APIs, 98 publicly visible jobs and zero orphan files eligible for cleanup at that time.
- Last recorded live population before the final security migration was one staff member/login and zero enquiries. These counts are historical, not a current guarantee.

Four nonempty backup files were independently found during recovery, and `backups/` is ignored/untracked:

- `backups/live-2026-12-05-1434-schema.sql` and `...-1434-data.sql` (before migrations 00002–00008/tag fill).
- `backups/live-2026-12-05-1455-schema.sql` and `...-1455-data.sql` (before migration 00009).

Only existence, size and ignore/tracking status were checked. Contents were not copied, printed or restore-tested. `.env.local` is ignored and not tracked. Do not expose credentials from environment files, CLI output or transcripts in future verification.

## Validation and limits of this recovery

**Newly run by Codex on the unchanged application code:**

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: **73 passed, 0 failed**, including the security regressions. The sandbox initially blocked tsx's local IPC socket; the authorised rerun outside the sandbox passed. Tests use PGlite and do not touch live Supabase.
- Git/GitHub checks confirmed the commit, remote PR head, open PRs and successful Vercel commit status.

**Historical results in Claude's final successful run, not repeated by Codex:**

- Production build passed and generated 192 pages.
- 54 desktop/phone browser tests passed against local development.
- 25 selected security, edge-case and public-form browser checks passed against the local production build.
- 73 unit tests passed; lint and typecheck passed.

No fresh browser suite or production build was needed for this documentation recovery. No live migrations, data changes, production deployment or PR merges were performed. No post-fix Security Review result was fetched. The handoff and instruction edits are local and uncommitted.

## Resume here

1. Check Vercel Security Review for `cooper/edge-cases` at `e248507`. Claude's previous read command was:

   ```bash
   npx vercel@latest security vulnerabilities --scope jonas-allen-co --repository JUSTINAPP/event-engineering-website --git-branch cooper/edge-cases
   ```

   This command lists review findings; it is not itself evidence that a new scan ran. Check the scan/commit association and review completion before claiming zero findings. The last pre-fix results were three medium findings on this branch: upload exhaustion, unsanitised HTML, and bin-date manipulation. Do not dismiss them just to make the count zero or deploy to trigger a scan without the necessary approval.
2. Reconcile stale documentation/PR descriptions when doing the next documentation update. `README.md` still says Supabase is “Not set up yet”; the opening of `docs/dev-log.md` says no migrations are live, contradicting its later security/live-update sections. Claude's project memory stops at 00008 and is also stale. Those historical files were preserved in this recovery; this handoff records the discrepancy.
3. Before any approved release, verify rather than assume: Supabase public signup disabled and redirect URLs set; staff invitations; Vercel `CRON_SECRET` and daily cleanup; Resend variables and notification delivery. The recovered notes list these as open; their current external configuration was not inspected.
4. Keep the known limitations separate from the completed fixes: symbol/emoji-only searches list all jobs; staff cannot truly clear the customer's event date because the UI falls back to it; forms have no general rate limit beyond the honeypot/upload quota; enquiry screens load only the latest 1,000 records. New jobs also have no service-page categories by default. These are documented backlog items, not fixes attempted during recovery.
5. Future phone-app integrations must pass request IDs/original values to the existing save/update/restore operations. Search and similar-job functions already live in Postgres for reuse. Size thresholds are configurable in `scale_limits`; client/location tables are maintained by triggers.

## Evidence sources and recovery method

- Repository: existing `AGENTS.md`, `README.md`, `docs/dev-log.md`, package/config files, current security implementation/tests, Git history/branches and ignore rules.
- Live read-only GitHub connector: branch inventory, all seven open PRs with exact head/base SHAs, and commit status for `e248507`.
- Claude project records in `~/.claude/projects/-Users-<user>-Developer-event-engineering-website/`, including `memory/MEMORY.md` and `memory/live-database-waits-for-dad.md`.
- Critical session: `73a53c0a-613b-4b4a-bd5e-5ef9054c3f0a.jsonl` (edge cases, public-form fix, backups/live approvals, Vercel findings, three security fixes and final push).
- Supporting sessions: `8eb227e4-6730-4c11-810c-d1d5f4004d2b` (staff), `4b23a37c-5dcc-4bf9-8f91-d845ba34ed17` (safety nets), `124ad997-7e6a-4353-a3d5-9f943b5f43df` (tags/search), `cb6d4fc5-9a60-4506-b70d-419a09a9f034` (CRM), `f480b2a0-f9b3-4e64-9cb9-770dff389c3c` (polish).
- Earlier public-site/import history in `~/.claude/projects/-Users-<user>-Documents-GitHub-event-engineering-website/` (`9e681b5e-ab74-4617-a1c3-917abff115ec`, `b211a1fe-6889-4990-8933-635feb5f5b1d`). The repository moved out of Documents after suspected iCloud interference with `.next`; keep development in `~/Developer`.

Only task-relevant decisions and evidence were consolidated. Credentials, tokens, login links, private records and raw transcript dumps are excluded. No Claude global settings/hooks were imported and no global Codex memory was changed.
