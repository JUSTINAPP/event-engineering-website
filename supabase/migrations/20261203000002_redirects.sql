-- Redirects from old URLs. Loaded from lib/redirects.ts by scripts/import-supabase.ts.
--
-- next.config.ts still reads lib/redirects.ts at build time; this table is the
-- editable copy for when redirects are managed in Supabase.
--
-- Same format as Next.js redirects: `source` has no trailing slash and may use
-- :params (e.g. /author/:slug); matching is case-insensitive.

create table public.redirects (
  id bigint generated always as identity primary key,
  source text not null unique,
  destination text not null,
  permanent boolean not null default true,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- a leading slash and no trailing slash
  constraint redirects_source_format check (source ~ '^/([^/]+(/[^/]+)*)?$')
);

create trigger redirects_updated_at before update on public.redirects for each row execute function public.set_updated_at();

alter table public.redirects enable row level security;
create policy "Redirects are public" on public.redirects for select to anon, authenticated using (true);

grant select on public.redirects to anon, authenticated;
grant all on public.redirects to service_role;
