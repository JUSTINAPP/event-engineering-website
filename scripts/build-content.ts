/**
 * Convert the raw WordPress export (data/wordpress-export/) into the site's
 * normalised content model (data/content/*.json). lib/content reads this JSON
 * when Supabase isn't configured.
 *
 *   npm run content        (also runs automatically before dev and build)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildContent } from "./content/build";

const OUT = path.resolve(import.meta.dirname, "../data/content");

const { pages, projects, posts, taxonomies, routePaths, report } = buildContent();

// ---- Write
mkdirSync(OUT, { recursive: true });
const write = (name: string, data: unknown) => writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data));
write("pages", pages);
write("projects", projects);
write("posts", posts);
write("taxonomies", taxonomies);
// Every page path, read by proxy.ts to send a real 404 for anything else
// (replaced from Supabase by scripts/sync-paths.ts when Supabase is configured)
write("paths", routePaths);

// ---- Report
const allPaths = [...pages, ...projects, ...posts].map((x) => x.path);
const dupes = allPaths.filter((p, i) => allPaths.indexOf(p) !== i);
console.log(
  `content: ${pages.length} pages (${pages.filter((p) => p.kind === "service").length} services, ${pages.filter((p) => p.kind === "team").length} team), ` +
    `${projects.length} projects, ${posts.length} posts -> data/content/`,
);
if (report.skipped.length) console.log("  skipped:\n    " + report.skipped.join("\n    "));
if (report.removedFooters.length) console.log("  removed embedded old footer from:", report.removedFooters.join(", "));
if (report.unknownModules.size) {
  console.log("  unknown Divi modules (kept as cleaned HTML):", Object.fromEntries(report.unknownModules));
}
if (report.unmatchedImages) console.log(`  ${report.unmatchedImages} images not in the media library (kept as plain URLs)`);
if (dupes.length) {
  console.error("  DUPLICATE PATHS:", dupes);
  process.exit(1);
}
