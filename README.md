# Event Engineering website

Event Engineering website rebuild, Next.js + Supabase on Vercel.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000 (runs `npm run content` first)
npm run build      # production build (also runs `npm run content` first)
npm run typecheck
npm run lint
```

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
- `proxy.ts`: sends a real 404 for any path not in `data/content/paths.json`. `npm run content` writes it from the export, or from Supabase's `route_paths` view when Supabase is configured (`scripts/sync-paths.ts`), so new Supabase pages go live on the next build.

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
- Drawings (`lib/forms/files.ts`: PDF, DWG or images, up to 5 files of 20 MB) go straight from the browser to the private `enquiry-files` bucket, using one-time links from the server. The submission's `files` column has their paths. Open them in the Supabase dashboard.
- The enquiry form then goes to `/thank-you/`, as on the old site.

The enquiry form needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY`; until then it shows disabled, with the email address and phone number. **Until `RESEND_API_KEY`, `FORMS_EMAIL_FROM` and `FORMS_EMAIL_TO` are set too, nobody is emailed about enquiries, so check `form_submissions` in Supabase.** Newsletter sign-ups stay off until then. Pages are prerendered, so redeploy after changing these.
There's no rate limiting beyond the honeypot yet. Files from enquiries that were never sent stay in the bucket.

## Supabase

Not set up yet. To set it up:

1. Create a Supabase project and copy `.env.example` to `.env.local` with its URL and keys.
2. Apply the migrations in `supabase/migrations/`:
   ```bash
   npx supabase init          # once, if there's no supabase/config.toml
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
3. Load the WordPress export: `npm run db:import -- --dry-run` to check the counts, then `npm run db:import`.
4. Restart `npm run dev`: content now comes from Supabase.
5. Optional: move the images off WordPress with `npm run images:migrate -- --dry-run`, then `npm run images:migrate`, and set `NEXT_PUBLIC_MEDIA_URL` to the value it prints. It copies every library image and its resized copies (about 15,000 files) into the public `media` bucket, keeping the uploads paths, and rewrites the URLs in Supabase. Files that fail keep loading from WordPress; re-run it to retry. `--only-used` copies just the images the content uses. Videos stay on WordPress, and the JSON fallback keeps its WordPress URLs.

Tables: `pages` (incl. services), `team`, `projects`, `news`, `categories` (project and news), `tags`, the join tables `project_categories`, `project_tags` and `news_categories`, `media` (the WordPress media library), `redirects` and `form_submissions`.
Page bodies are stored as JSON (`sections`) in the same block model as `lib/content/types.ts`.
Anyone can read published content; only the secret key can write. `form_submissions` is private.

Content reads are cached for an hour in Supabase mode; call `revalidateTag("pages" | "projects" | "posts" | "taxonomies")` to refresh sooner.
`next.config.ts` still takes redirects from `lib/redirects.ts`; the `redirects` table is a copy for managing them in Supabase later.

### Jobs

Each project has a `client`, `location`, `year`, `types` (the service page slugs, plus `fitouts`) and a `show_on_website` switch.

- The public only sees projects with both `published` and `show_on_website` on; the database enforces it. New projects start with `show_on_website` off.
- After switching a project on, redeploy: its page is a 404 until the next build. Lists update within an hour.
- The portfolio page filters by type, client and area, kept in the URL. Locations are free text, so `lib/content/areas.ts` groups them into areas; add new places there.
- `npm run jobs:details` works out the details from the WordPress export and `data/job-details.json`. Add `-- --apply` to save them to Supabase; it only fills blank fields.
- `docs/job-details-review.md` lists what's still blank, for staff to fill in. Copy their answers into `data/job-details.json`, then run with `-- --apply --review` to save them and rewrite the list.
