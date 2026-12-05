/**
 * `next dev` starts from scratch each time (next.config.ts):  npm test
 *
 * In Next 16.4.6, restarting `next dev` with the compile cache from an earlier
 * session (.next/dev/cache) can make the server answer every page's hot-reload
 * connection with "restart". The page reloads, and so does the next one: /admin
 * reloaded many times a second, showing "The server could not finish this Suspense
 * boundary". On 6 December 2026, 5 of 5 warm restarts misbehaved and 2 of 5 never
 * stopped reloading; with the cache off, 0 of 6.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import nextConfig from "../next.config";

test("next dev doesn't reuse its compile cache from an earlier session", () => {
  assert.equal(nextConfig.experimental?.turbopackFileSystemCacheForDev, false);
});

test("builds still reuse theirs", () => {
  assert.notEqual(nextConfig.experimental?.turbopackFileSystemCacheForBuild, false);
});
