-- Staff access for /admin.
--
-- Signing in isn't enough to see anything private: the person must also be in
-- `staff`, which only the secret key can change (scripts/add-staff.ts).
-- /admin reads and writes as the signed-in person, so these rules apply to it.

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.staff is 'Who can use /admin. Add people with scripts/add-staff.ts.';

-- RLS with no policies: only is_staff() and the secret key can read it.
alter table public.staff enable row level security;
revoke all on public.staff from anon, authenticated;
grant all on public.staff to service_role;

-- Security definer, so it can read `staff` for people who can't.
create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_staff() from public;
-- anon too: the policy on projects below runs for every visitor.
grant execute on function public.is_staff() to anon, authenticated, service_role;

-- ---------------------------------------------------------------- jobs

alter table public.projects
  add column start_date date,
  add column end_date date,
  add constraint projects_dates_check check (end_date >= start_date);

-- The only existing rule this changes. It hid jobs that aren't on the website
-- from everyone, staff included. The public still sees exactly what it did.
alter policy "Only jobs switched on are public" on public.projects
  using (show_on_website or (select public.is_staff()));

create policy "Staff can read every job" on public.projects
  for select to authenticated using ((select public.is_staff()));
create policy "Staff can add jobs" on public.projects
  for insert to authenticated with check ((select public.is_staff()));
create policy "Staff can edit jobs" on public.projects
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- No delete.
grant insert, update on public.projects to authenticated;

-- ---------------------------------------------------------------- enquiries (read only)

create policy "Staff can read submissions" on public.form_submissions
  for select to authenticated using ((select public.is_staff()));
grant select on public.form_submissions to authenticated;

-- ---------------------------------------------------------------- files

create policy "Staff can add job photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'jobs' and (select public.is_staff()));

create policy "Staff can read enquiry drawings" on storage.objects
  for select to authenticated
  using (bucket_id = 'enquiry-files' and (select public.is_staff()));
