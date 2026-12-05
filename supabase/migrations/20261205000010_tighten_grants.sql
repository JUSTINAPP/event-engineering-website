-- Tighter permissions, from Supabase's security advisors (see docs/PROJECT_PROGRESS.md §10).
-- Nothing a visitor or staff member can do changes: RLS already stopped all of it.
-- This removes permissions they were granted by default but never needed.

-- 1. Trigger functions run when a row changes. Nobody should call them directly through the
--    API (/rest/v1/rpc/...). Postgres refuses to run one outside a trigger anyway, so this only
--    clears the warnings. Triggers still fire: Postgres doesn't check EXECUTE when one fires.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

-- 2. Visitors (signed out) only ever read the website's content. RLS has no write policy for
--    them, so writes already failed; now they aren't granted at all. Staff (authenticated)
--    and the secret key keep theirs.
revoke insert, update, delete on table
  public.categories,
  public.media,
  public.news,
  public.news_categories,
  public.pages,
  public.project_categories,
  public.project_tags,
  public.projects,
  public.redirects,
  public.route_paths,
  public.tags,
  public.team
from anon;
