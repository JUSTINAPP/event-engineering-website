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

Images still load from `www.eventengineering.com.au/wp-content/uploads/`.
The contact and newsletter forms are UI only; submitting does nothing yet.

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

Tables: `pages` (incl. services), `team`, `projects`, `news`, `categories` (project and news), `tags`, the join tables `project_categories`, `project_tags` and `news_categories`, `media` (the WordPress media library), `redirects` and `form_submissions`.
Page bodies are stored as JSON (`sections`) in the same block model as `lib/content/types.ts`.
Anyone can read published content; only the secret key can write. `form_submissions` is private.

Content reads are cached for an hour in Supabase mode; call `revalidateTag("pages" | "projects" | "posts" | "taxonomies")` to refresh sooner.
`next.config.ts` still takes redirects from `lib/redirects.ts`; the `redirects` table is a copy for managing them in Supabase later.
