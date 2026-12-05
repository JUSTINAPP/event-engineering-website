/**
 * Give someone a login for /admin.
 *
 *   npm run staff:add -- name@example.com          # add them; they sign in at /admin/login/
 *   npm run staff:add -- name@example.com --link   # also print a one-time sign-in link for localhost
 *   npm run staff:add -- name@example.com --name=Cooper   # the name shown in the history; run again to change it
 *
 * Doesn't email anyone. Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and
 * the migrations in supabase/migrations/.
 */
import { adminClient } from "./supabase-admin";

async function main() {
  const email = process.argv.slice(2).find((a) => a.includes("@"));
  if (!email) throw new Error("Which email address? npm run staff:add -- name@example.com");
  const name = process.argv.find((a) => a.startsWith("--name="))?.slice(7).trim();
  const db = adminClient();

  const created = await db.auth.admin.createUser({ email, email_confirm: true });
  if (created.error && created.error.code !== "email_exists") throw created.error;
  // Also how to find the id of someone who already has a login
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;

  const staff = await db.from("staff").upsert({ user_id: data.user.id, ...(name ? { name } : {}) });
  if (staff.error) throw new Error(`staff: ${staff.error.message}`);
  console.log(`${email} can use /admin.`);
  if (process.argv.includes("--link")) {
    console.log(`http://localhost:${process.env.PORT ?? 3000}/admin/auth/confirm/?token_hash=${data.properties.hashed_token}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
