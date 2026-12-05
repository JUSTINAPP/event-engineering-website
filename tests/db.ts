/** An in-memory Postgres with this project's migrations, set up like Supabase. Nothing leaves this computer. */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DIR = path.resolve(import.meta.dirname, "../supabase/migrations");

// The parts of Supabase the migrations use. Like the real thing, new tables and
// functions are open to every role unless a migration says otherwise.
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now());
  create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
`;

export async function testDb() {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(DIR, f), "utf8"));
  }
  return db;
}

export type Who = "anon" | "service_role" | "owner" | { user: string };

/** Run SQL as a visitor, the secret key, the database owner, or someone signed in. */
export async function as<T = Record<string, unknown>>(db: PGlite, who: Who, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    const user = typeof who === "object" ? who.user : "";
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
    if (who !== "owner") await tx.exec(`set local role ${typeof who === "object" ? "authenticated" : who}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
