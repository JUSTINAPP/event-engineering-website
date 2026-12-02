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

Content currently comes from the WordPress export, not Supabase.

- `data/wordpress-export/`: raw WordPress REST API JSON (see `docs/content-inventory.md`), plus `divi-styles.json`.
- `scripts/fetch-divi-styles.ts`: one-off export step. Reads the Divi design settings the REST API doesn't return (section/row/slide backgrounds, text styles, card hover effects, spacing) from the live site's per-page CSS into `divi-styles.json`. Re-run it if the live pages' design changes; it fetches CSS text only.
- `scripts/build-content.ts`: converts it, including the Divi page-builder markup and design settings, into clean blocks in `data/content/` (generated, gitignored).
- `app/globals.css`: the theme, matched to the live Divi site's computed styles.
- `lib/content/`: the only place the app reads content from. Swap its loaders for Supabase queries later and keep the function signatures and the types in `lib/content/types.ts`.
- `lib/content/config.ts`: service and team page lists, skipped items and slug fixes.
- `lib/redirects.ts`: redirects from old WordPress URLs, used by `next.config.ts`.
- `proxy.ts`: sends a real 404 for any path not in `data/content/paths.json` (written by `npm run content`). Keep that list in sync when content moves to Supabase.

Images still load from `www.eventengineering.com.au/wp-content/uploads/`.
The contact and newsletter forms are UI only; submitting does nothing yet.
