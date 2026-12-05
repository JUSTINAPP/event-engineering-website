import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { sessionClient } from "./session";

/** The signed-in person's client, for pages, Server Actions and route handlers. */
export async function serverClient() {
  // Sessions depend on the current time, so never run this while prerendering.
  await connection();
  const store = await cookies();
  const db = sessionClient({
    getAll: () => store.getAll(),
    setAll(list) {
      try {
        list.forEach(({ name, value, options }) => store.set(name, value, options));
      } catch {
        // Pages can't set cookies while rendering; proxy.ts has already refreshed the session.
      }
    },
  });
  if (!db) throw new Error("/admin needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return db;
}
