-- Enquiries as a pipeline: status, who's handling it, follow-ups, notes and the job it became.
--
-- Only adds to what's there: no existing column, rule or row changes. The old
-- `status` column isn't used by /admin; `stage` is.

alter table public.form_submissions
  add column stage text not null default 'new' check (stage in ('new', 'contacted', 'quoted', 'won', 'lost')),
  add column lost_reason text,
  add column assigned_to uuid references public.staff (user_id) on delete set null,
  add column follow_up_on date,
  add column client text,
  add column project_id bigint references public.projects (id) on delete set null,
  add constraint form_submissions_lost_reason_check check ((stage = 'lost') = (lost_reason is not null));

comment on column public.form_submissions.client is 'The client''s name, spelled as on their jobs (projects.client).';
comment on column public.form_submissions.project_id is 'The job it became.';

-- Staff could already put enquiries in the bin. Now they can change these too, but still not what the customer wrote.
grant update (stage, lost_reason, assigned_to, follow_up_on, client, project_id) on public.form_submissions to authenticated;

-- ---------------------------------------------------------------- notes

create table public.enquiry_notes (
  id bigint generated always as identity primary key,
  enquiry_id uuid not null references public.form_submissions (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index enquiry_notes_enquiry_id_idx on public.enquiry_notes (enquiry_id);
comment on table public.enquiry_notes is 'Staff notes on enquiries. Who wrote each one is in audit_log.';

alter table public.enquiry_notes enable row level security;
revoke all on public.enquiry_notes from anon, authenticated;
select public.protect_table('public.enquiry_notes', private => true);

-- Notes can be added and binned, not rewritten.
grant select, insert (enquiry_id, body), update (deleted_at) on public.enquiry_notes to authenticated;
create policy "Staff can read notes" on public.enquiry_notes
  for select to authenticated using ((select public.is_staff()));
create policy "Staff can add notes" on public.enquiry_notes
  for insert to authenticated with check ((select public.is_staff()));
create policy "Staff can bin notes" on public.enquiry_notes
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- Deleting an enquiry for good deletes its notes too, and bin_first() only allows that from the bin.
create function public.bin_notes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.enquiry_notes set deleted_at = now() where enquiry_id = old.id and deleted_at is null;
  return old;
end;
$$;
revoke execute on function public.bin_notes() from public, anon, authenticated, service_role;
create trigger bin_notes before delete on public.form_submissions for each row execute function public.bin_notes();

-- ---------------------------------------------------------------- who and how many

-- `staff` itself is private. This gives staff each other's names, and anyone else nothing.
create function public.staff_names()
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, coalesce(s.name, split_part(u.email, '@', 1))
  from public.staff s join auth.users u on u.id = s.user_id
  where public.is_staff()
  order by 2;
$$;
revoke execute on function public.staff_names() from public, anon, authenticated, service_role;
grant execute on function public.staff_names() to authenticated;

-- Runs as the signed-in person, so anyone who isn't staff gets zeros.
-- Everything but new_this_week covers the last 12 months.
create function public.enquiry_numbers()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with recent as (
    select id, created_at, stage, coalesce(nullif(fields ->> 'project_type', ''), 'other') as type
    from public.form_submissions
    where form = 'contact' and deleted_at is null and created_at > now() - interval '12 months'
  ),
  -- The last time it left New, so a move that was undone doesn't count
  responses as (
    select r.id, max(l.at) - r.created_at as took
    from recent r join public.audit_log l on l.table_name = 'form_submissions' and l.row_id = r.id::text
    where r.stage <> 'new' and l.before ->> 'stage' = 'new' and l.after ->> 'stage' in ('contacted', 'quoted', 'won')
    group by r.id, r.created_at
  )
  select jsonb_build_object(
    'new_this_week', (
      select count(*) from recent
      where created_at >= date_trunc('week', now() at time zone 'Australia/Sydney') at time zone 'Australia/Sydney'
    ),
    'response_hours', (select extract(epoch from avg(took)) / 3600 from responses),
    'responses', (select count(*) from responses),
    'won', (select count(*) from recent where stage = 'won'),
    'lost', (select count(*) from recent where stage = 'lost'),
    'types', (select coalesce(jsonb_object_agg(type, n), '{}') from (select type, count(*) as n from recent group by type) t)
  );
$$;
revoke execute on function public.enquiry_numbers() from public, anon, authenticated, service_role;
grant execute on function public.enquiry_numbers() to authenticated;
