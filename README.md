# Event Engineering website

Event Engineering website rebuild, Next.js + Supabase on Vercel.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000 (runs `npm run content` first)
npm run build      # production build (also runs `npm run content` first)
npm run typecheck
npm run lint
npm test           # database triggers, search and wording, in an in-memory Postgres
npm run test:e2e   # /admin in a real browser, on the local database (first time: npx playwright install chromium)
```

### Local database

`npm run dev` uses the hosted Supabase project in `.env.local`. To work without touching it, use a local copy in Docker:

```bash
npm run dev:local      # start: open Docker Desktop first. Prints a link to sign in to /admin
                       # Ctrl+C stops the site
npx supabase stop      # stop the local database, keeping its data
npx supabase db reset  # wipe it; the next dev:local loads the WordPress export again
```

The first start takes a few minutes. Local keys aren't saved to a file, and no emails are sent.

## Content

Content comes from Supabase when its env vars are set (see `.env.example`),
and otherwise from JSON built from the WordPress export. Both give the same pages.

- `data/wordpress-export/`: raw WordPress REST API JSON (see `docs/content-inventory.md`), plus `divi-styles.json`.
- `scripts/fetch-divi-styles.ts`: one-off export step. Reads the Divi design settings the REST API doesn't return (section/row/slide backgrounds, text styles, card hover effects, spacing) from the live site's per-page CSS into `divi-styles.json`. Re-run it if the live pages' design changes; it fetches CSS text only.
- `scripts/build-content.ts`: converts it, including the Divi page-builder markup and design settings, into clean blocks in `data/content/` (generated, gitignored).
- `app/globals.css`: the theme, matched to the live Divi site's computed styles.
- `lib/content/`: the only place the app reads content from. `index.ts` picks `supabase.ts` or `json.ts`; both return the types in `types.ts`.
- `lib/content/config.ts`: service and team page lists, skipped items and slug fixes.
- `lib/redirects.ts`: redirects from old WordPress URLs, used by `next.config.ts`.
- `proxy.ts`: sends a real 404 for any path not in `data/content/paths.json`. `npm run content` writes it from the export, or from Supabase's `route_paths` view when Supabase is configured (`scripts/sync-paths.ts`), so new Supabase pages go live on the next build. Jobs switched on in `/admin` don't wait for one: unknown `/project/…` paths are looked up in Supabase.

## SEO

- Titles, descriptions and sharing images come from the Yoast data in the export (`seo` on each page, project, post and archive; `lib/metadata.ts`). Yoast marked every news post noindex; that isn't carried over, so posts are indexed and in the sitemap.
- `app/sitemap.ts` (`/sitemap.xml`, every page including news posts) and `app/robots.ts` (`/robots.txt`). The old Yoast sitemap URLs redirect to `/sitemap.xml`.
- `components/site/StructuredData.tsx`: LocalBusiness JSON-LD on every page, from `lib/content/site.ts`.
- Alt text: `npx tsx scripts/alt-text-drafts.ts` lists images without alt text and drafts some in `data/alt-text.json` (review list with thumbnails: `docs/alt-text-review.md`). Approved entries (`"approved": true`) are applied by `npm run content`.

Images load from `www.eventengineering.com.au/wp-content/uploads/` until `npm run images:migrate` has run (see Supabase below).

## Forms

The project enquiry form (`/contact-us/`) and the newsletter sign-up (exit-intent popup) use Server Actions in `lib/forms/actions.ts`:

- Server-side validation (`lib/forms/validate.ts`); errors show under the fields and the typed values are kept.
- A honeypot field catches bots: they get the normal result but nothing is saved or sent.
- Submissions are saved to Supabase's `form_submissions` table with the secret key, then Resend emails the team (`FORMS_EMAIL_TO`). The enquiry email's reply-to is the sender. If the email fails, the submission is still saved and the error is logged.
- Drawings (`lib/forms/files.ts`: PDF, DWG or images, up to 5 files of 20 MB) go straight from the browser to the private `enquiry-files` bucket, using one-time links from the server. The submission's `files` column has their paths. Staff open them from `/admin/enquiries/`.
- Each enquiry carries an id the browser makes (`request_id`), so pressing Send again after a dropped connection saves it once. Without migration `20261205000008`, enquiries are still saved, just without that check.
- The enquiry form then goes to `/thank-you/`, as on the old site.

The enquiry form needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY`; until then it shows disabled, with the email address and phone number. **Until `RESEND_API_KEY`, `FORMS_EMAIL_FROM` and `FORMS_EMAIL_TO` are set too, nobody is emailed about enquiries, so check `/admin/enquiries/`.** Newsletter sign-ups stay off until then. Pages are prerendered, so redeploy after changing these.
Each visitor gets upload links for up to 15 files a day, and everyone together 200 (`lib/forms/files.ts`; `allow_uploads()` in the database counts them, by a hash of the visitor's IP address). Drawings from forms that were never sent are deleted the next day by the daily clean-up. There's no other rate limiting beyond the honeypot.

## Supabase

**Set up and live.** The project's live Supabase database has every migration on `main` (18, verified 5 December 2026). The current state, and anything waiting for approval, is in `docs/PROJECT_PROGRESS.md`.

- **`.env.local` points at the live database.** Every script that reads it works on the live database. Those that change data (`db:import`, `jobs:* -- --apply`, `staff:add`, `images:migrate`, `db:purge`) and migrations need Cooper's approval and a fresh backup first (see `AGENTS.md`).
- **For development, use `npm run dev:local`** (Docker). It runs a local copy with the same migrations and test users (see [Local database](#local-database)), and never touches live.
- **Where content comes from:** previews read the live database. Production has no Supabase settings yet, so it serves the same content from the generated JSON (`lib/content/`), and `/admin` is off there.
- **New migrations** apply locally with `npx supabase migration up`, and to live only with approval: `npx supabase db push`, after a fresh backup.

To set up a **new** Supabase project from scratch (how the live one was made):

1. Create a Supabase project and copy `.env.example` to `.env.local` with its URL and keys.
2. Apply the migrations in `supabase/migrations/`:
   ```bash
   npx supabase init          # once, if there's no supabase/config.toml
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
3. Load the WordPress export: `npm run db:import -- --dry-run` to check the counts, then `npm run db:import`.
4. Restart the site: content now comes from Supabase.
5. Optional: move the images off WordPress with `npm run images:migrate -- --dry-run`, then `npm run images:migrate`, and set `NEXT_PUBLIC_MEDIA_URL` to the value it prints. It copies every library image and its resized copies (about 15,000 files) into the public `media` bucket, keeping the uploads paths, and rewrites the URLs in Supabase. Files that fail keep loading from WordPress; re-run it to retry. `--only-used` copies just the images the content uses. Videos stay on WordPress, and the JSON fallback keeps its WordPress URLs.

Tables: `pages` (incl. services), `team`, `projects`, `news`, `categories` (project and news), `tags`, the join tables `project_categories`, `project_tags` and `news_categories`, `media` (the WordPress media library), `redirects` and `form_submissions`.
Page bodies are stored as JSON (`sections`) in the same block model as `lib/content/types.ts`.
Anyone can read published content. Staff can also read everything in `projects` and `form_submissions`, add and edit projects, and manage enquiries; everything else needs the secret key.

Content reads are cached for an hour in Supabase mode; call `revalidateTag("pages" | "projects" | "posts" | "taxonomies")` to refresh sooner.
`next.config.ts` still takes redirects from `lib/redirects.ts`; the `redirects` table is a copy for managing them in Supabase later.

### Jobs

Each project has a `client`, `location`, `year`, `types` (the service page slugs, plus `fitouts`) and a `show_on_website` switch.

- The public only sees projects with both `published` and `show_on_website` on; the database enforces it. New projects start with `show_on_website` off.
- The portfolio page filters by type, client and area, kept in the URL. Locations are free text, so `lib/content/areas.ts` groups them into areas; add new places there.
- `npm run jobs:details` works out the details from the WordPress export and `data/job-details.json`. Add `-- --apply` to save them to Supabase; it only fills blank fields. Staff fill in the rest at `/admin/needs-details/`. A `question` in that file is asked there until someone answers it.

### Tags, clients and locations

- Engineering tags are columns on each job: `structure_types`, `settings` (indoor/outdoor), `duration` (temporary/permanent), `size_m` (largest dimension) and `materials`.
- **What small, medium and large mean** is the one row in the `scale_limits` table. Change it in the Supabase dashboard and every job and filter follows.
- `clients` and `locations` list each client and place once. Don't edit them: triggers keep them matching `projects.client` (several are separated by semicolons) and `projects.places`.
- `projects.location` is the text the website shows. Changing a job's location in `/admin` rewrites it. The portfolio's areas come from that text (`lib/content/areas.ts`).
- `npm run jobs:tags` suggests tags from the wording on each job's page (rules in `lib/admin/tags.ts`) and locations from `data/job-locations.json`, and lists them in `docs/job-tags-review.md`. Add `-- --apply` to save them. Like every script here, it uses the database in `.env.local`.

### Search

`search_jobs()` in the database does the searching, filtering, sorting and counting (`supabase/migrations/20261205000004_job_search.sql`), and `similar_jobs()` finds jobs with the most in common. Both work for any signed-in staff member, so the phone app can call them:

```ts
await supabase.rpc("search_jobs", { q: "hanging", filters: ["type:public-art"], sort: "best", max_rows: 20 });
```

Add synonyms in the `search_synonyms` table. In `/admin`, press Cmd+K (Ctrl+K on Windows) to search from any page.

## Staff backend (`/admin`)

Staff log jobs, edit them, fill in missing details and work through enquiries.

- Sign-in is by emailed link. Add people with `npm run staff:add -- name@example.com`; add `--link` to print a sign-in link for localhost, since Supabase's built-in email only sends a few an hour.
- In the Supabase dashboard, turn off **Allow new users to sign up** and add the site's address (locally `http://localhost:3000/**`) to the Auth redirect URLs.
- Signing in isn't enough: the database only lets people in the `staff` table see or change anything private (`supabase/migrations/20261205000001_staff.sql`). `/admin` acts as the signed-in person and never uses the secret key.
- Photos are resized in the browser and stored under `jobs/` in the public `media` bucket, so a draft's photos can be opened by anyone with the exact link.
- Imported jobs keep their page layout and text: `/admin` changes their details, cover and photos (`lib/admin/photos.ts`). Jobs logged in `/admin` get a simple page (`jobPage` in `lib/admin/jobs.ts`).
- **Look:** `app/admin/admin.css` has the colours and sizes at the top. Use `PageHead` and `Empty` (`components/admin/Page.tsx`) and `Dialog` for new screens. Before and after: `docs/admin-polish/`.
- **Keyboard shortcuts:** press `?` on any screen. The list is in `lib/admin/shortcuts.ts`.
- **Browser tests** (`tests/e2e/`) only run on the local database, and remove the records they make (named “E2E …”).
- New jobs have no categories, so they show in the portfolio but not in the service pages' category lists.

### Enquiries

`/admin/enquiries/` has a board (drag between New, Contacted, Quoted, Won and Lost), a list with filters, numbers, reply templates and newsletter sign-ups. My day, in the main menu, shows what needs doing. ⌘K finds enquiries too.

- The details are columns on `form_submissions` (`stage`, `assigned_to`, `follow_up_on`, `event_on`, `quote_value`, `client`, `project_id`). Staff can change those, but not what the customer wrote. Notes are in `enquiry_notes` and staff's files in `enquiry_files`.
- An enquiry's timeline comes from `audit_log`, so there's no second history.
- `client` is the client's name, spelled as on their jobs. Renaming a client on its jobs doesn't change old enquiries.
- **Replies** are copied, never sent. Past jobs to link to come from `jobs_for_enquiry()`, and only include jobs on the website.
- **Nudges:** amber after 24 hours without a reply, "Gone quiet" after 7 days without activity, red when the event is within 14 days. The numbers are at the top of "what needs doing" in `lib/admin/enquiry.ts`.
- **Files** staff add go under `staff/` in the private `enquiry-files` bucket. Uploads that were never attached are deleted the next day by the daily clean-up.
- **Saved filters** are the list's address with a name. They and reply templates are shared by everyone.
- **Convert to job** makes a draft job, off the website, and marks the enquiry won. The message isn't copied, because a job can go on the website.
- Response time runs until an enquiry leaves New for Contacted, Quoted or Won. Put spam in the bin, not Lost, so it doesn't count. Quote values don't include GST.
- `npm run enquiries:test` loads 20 made-up enquiries into the local database. Run it again for fresh dates. It can't reach the live one.

### Safety nets

`supabase/migrations/20261205000002_safety_nets.sql` covers `projects`, `media`, `form_submissions` and everything else staff can edit for enquiries:

- **History:** triggers save every change to `audit_log` (who, when, before and after). Staff can read it; nobody can change it, not even the secret key. Names come from `npm run staff:add -- name@example.com --name=Cooper`.
- **Undo:** saving shows an Undo button (`undo_changes()` takes back several changes together, or none), and each record's History page can restore any version (`restore_version()`).
- **Bin:** deleting sets `deleted_at`, which hides a record from the public. The database stamps it with the current time and refuses any other, so nothing can be backdated to be deleted early. Records can't be deleted without it. After 30 days they're deleted for good with their uploaded files, by a daily Vercel task (`vercel.json`; set `CRON_SECRET`) or `npm run db:purge`. Deleting an enquiry for good also erases it from the history, except who put it in the bin and when.
- **Page HTML** is cleaned again whenever a page is shown (`lib/content/safe-html.ts`), because staff can save a job straight to the database without the build's cleaning.
- **Two people at once:** saving can't wipe out a change someone else made since the page opened (or one you made on your phone). A job asks first and lists their changes; an enquiry, template or restore says it's changed and shows the latest. New jobs and notes carry a `request_id`, so sending one again after a dropped connection doesn't add it twice.
- **Signed out mid-edit:** saving says so and keeps what was typed (`proxy.ts`); sign in again in another tab, then save.
- **Export:** **Export everything** in the **More** menu in `/admin`, or `npm run db:export`, saves every table as JSON and CSV in a dated zip. It includes enquiries, so keep it private. Photos and drawings aren't in it.

To cover a new table that staff can edit, add `select public.protect_table('public.<table>');` to its migration and add it to `lib/admin/records.ts`. `npm test` fails until the first is done.
