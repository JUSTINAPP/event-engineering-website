-- Tools for working through enquiries: event dates, quote values, attached files, reply
-- templates, saved filters, search, matching past jobs, and undoing several changes at once.
--
-- Only adds to what's there. enquiry_numbers() keeps its figures and gains more.

alter table public.form_submissions
  add column event_on date,
  add column quote_value numeric(12, 2) check (quote_value >= 0);
comment on column public.form_submissions.event_on is 'Set by staff. Until then it''s the start date the customer gave (fields).';
comment on column public.form_submissions.quote_value is 'Dollars, without GST.';
grant update (event_on, quote_value) on public.form_submissions to authenticated;

-- ---------------------------------------------------------------- new tables

create table public.reply_templates (
  id bigint generated always as identity primary key,
  name text not null check (length(btrim(name)) between 1 and 80),
  -- {name}, {company}, {type}, {jobs} and {me} are filled in when it's used
  body text not null check (length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table public.saved_filters (
  id bigint generated always as identity primary key,
  name text not null check (length(btrim(name)) between 1 and 80),
  -- The enquiry list's address after the "?"
  query text not null check (length(query) <= 1000),
  created_at timestamptz not null default now()
);

-- Files staff add. The customer's own are in form_submissions.files.
create table public.enquiry_files (
  id bigint generated always as identity primary key,
  enquiry_id uuid not null references public.form_submissions (id) on delete cascade,
  path text not null unique check (path ~ '^staff/[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  name text not null check (length(name) between 1 and 200),
  created_at timestamptz not null default now()
);
create index enquiry_files_enquiry_id_idx on public.enquiry_files (enquiry_id);
comment on table public.enquiry_files is 'Files staff attached to enquiries, in the private enquiry-files bucket.';

do $$
declare
  t text;
begin
  foreach t in array array['reply_templates', 'saved_filters', 'enquiry_files'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('create policy "Staff can read" on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "Staff can add" on public.%I for insert to authenticated with check ((select public.is_staff()))', t);
    execute format('create policy "Staff can edit" on public.%I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end;
$$;
select public.protect_table('public.reply_templates');
select public.protect_table('public.saved_filters');
select public.protect_table('public.enquiry_files', private => true);

grant insert (name, body), update (name, body, deleted_at) on public.reply_templates to authenticated;
grant insert (name, query), update (deleted_at) on public.saved_filters to authenticated;
grant insert (enquiry_id, path, name), update (deleted_at) on public.enquiry_files to authenticated;

-- Deleting an enquiry for good deletes these too, and bin_first() only allows that from the bin.
create function public.bin_files()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.enquiry_files set deleted_at = now() where enquiry_id = old.id and deleted_at is null;
  return old;
end;
$$;
revoke execute on function public.bin_files() from public, anon, authenticated, service_role;
create trigger bin_files before delete on public.form_submissions for each row execute function public.bin_files();

-- Add only: no rule lets staff overwrite or delete a file. The daily purge does that.
create policy "Staff can add enquiry files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'enquiry-files' and (storage.foldername(name))[1] = 'staff' and (select public.is_staff()));

-- ---------------------------------------------------------------- the screens' list

-- Runs as the person asking, so only staff see anything.
create view public.enquiry_list
with (security_invoker = true)
as
  select s.id, s.name, s.email, s.created_at, s.stage, s.lost_reason, s.assigned_to, s.follow_up_on, s.client, s.project_id, s.event_on, s.quote_value,
    s.fields ->> 'phone' as phone, s.fields ->> 'company' as company, s.fields ->> 'project_type' as type, s.fields ->> 'start_date' as start_date,
    left(s.message, 200) as preview,
    greatest(
      s.created_at,
      (select max(a.at) from public.audit_log a where a.table_name = 'form_submissions' and a.row_id = s.id::text),
      (select max(n.created_at) from public.enquiry_notes n where n.enquiry_id = s.id and n.deleted_at is null),
      (select max(f.created_at) from public.enquiry_files f where f.enquiry_id = s.id and f.deleted_at is null)
    ) as active_at
  from public.form_submissions s
  where s.form = 'contact' and s.deleted_at is null;
revoke all on public.enquiry_list from anon, authenticated, service_role;
grant select on public.enquiry_list to authenticated, service_role;

-- ---------------------------------------------------------------- search

-- Every word has to match, like search_jobs(). Part of a phone number works too.
create function public.search_enquiries(q text, max_rows integer default 5)
returns table (id uuid, name text, company text, stage text, created_at timestamptz)
language sql
stable
set search_path = ''
as $$
  with s as materialized (
    select query, case when q !~ '[[:alpha:]]' then regexp_replace(regexp_replace(q, '\D', '', 'g'), '^(61|0)', '') end as digits
    from public.search_query(q)
  )
  select e.id, coalesce(e.name, e.email), coalesce(e.client, e.fields ->> 'company'), e.stage, e.created_at
  from s cross join public.form_submissions e
  where e.form = 'contact' and e.deleted_at is null and (
    public.search_words(concat_ws(' ',
      e.name, e.email, translate(e.email, '@.', '  '), e.client, e.fields ->> 'company', e.fields ->> 'location', e.message,
      (select string_agg(n.body, ' ') from public.enquiry_notes n where n.enquiry_id = e.id and n.deleted_at is null)
    )) @@ s.query
    or (length(s.digits) >= 3 and regexp_replace(e.fields ->> 'phone', '\D', '', 'g') like '%' || s.digits || '%')
  )
  order by e.stage in ('won', 'lost'), e.created_at desc
  limit max_rows;
$$;

-- Past jobs on the website to show a customer. With q, the ones that match it. Without,
-- the ones with most in common with the enquiry's type, state and wording. Sharing
-- something rare counts for more, and so does sharing it with the job's title or details.
create function public.jobs_for_enquiry(enquiry uuid, q text default '', max_rows integer default 6)
returns table (id bigint, title text, path text, year integer, image text, shared text[])
language sql
stable
set search_path = ''
as $$
  with e as (select s.message, s.fields from public.form_submissions s where s.id = enquiry),
  jobs as materialized (
    select p.id, d.doc, public.job_facets(p) as facets
    from public.projects p join public.job_search d on d.project_id = p.id
    where p.deleted_at is null and p.published and p.show_on_website
  ),
  words as (
    select distinct w from e, regexp_split_to_table(lower(e.message), '[^[:alpha:]]+') w
    where q = '' and length(w) > 3 and numnode(plainto_tsquery('pg_catalog.english', w)) > 0
      -- Words any enquiry might use
      and w <> all ('{able,also,around,chat,could,event,events,hello,help,hope,install,know,like,look,looking,make,need,needs,please,possible,project,quote,sure,team,thanks,want,week,weekend,work,would,year}')
  ),
  clues as materialized (
    select w as clue, j.id, case when ts_filter(j.doc, '{a,b}') @@ s.query then 1 else 0.5 end as strength
    from words cross join lateral public.search_query(w) s join jobs j on j.doc @@ s.query
    union all
    select f, j.id, 1 from e, jobs j, unnest(j.facets) f
    where q = '' and f in (
      'type:' || (e.fields ->> 'project_type'),
      'place:' || upper(substring(e.fields ->> 'location' from '(?i)\m(NSW|VIC|QLD|WA|SA|TAS|ACT|NT)\M'))
    )
    union all
    select q, j.id, ts_rank(j.doc, s.query)::numeric from public.search_query(q) s join jobs j on j.doc @@ s.query where q <> ''
  ),
  weights as (select clue, ln(1 + (select count(*) from jobs)::numeric / count(*)) as weight from clues group by clue)
  select p.id, p.title, p.path, p.year,
    coalesce(nullif(split_part(p.featured_image ->> 'srcSet', ' ', 1), ''), p.featured_image ->> 'src'),
    case when q = '' then (array_agg(c.clue order by w.weight * c.strength desc, c.clue))[1:4] else '{}' end
  from clues c join weights w using (clue) join public.projects p on p.id = c.id
  group by p.id
  order by sum(w.weight * c.strength) desc, p.published_at desc
  limit max_rows;
$$;

-- ---------------------------------------------------------------- undo several changes

-- Undoes them all, or none if any of those records has changed since.
create function public.undo_changes(changes bigint[])
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  change bigint;
begin
  foreach change in array changes loop
    if not public.restore_version(change, true) then
      raise exception 'Changed since' using errcode = 'no_data_found';
    end if;
  end loop;
  return true;
exception when no_data_found then
  return false;
end;
$$;

revoke execute on function public.search_enquiries(text, integer), public.jobs_for_enquiry(uuid, text, integer), public.undo_changes(bigint[])
  from public, anon, authenticated, service_role;
grant execute on function public.search_enquiries(text, integer), public.jobs_for_enquiry(uuid, text, integer), public.undo_changes(bigint[]) to authenticated;

-- ---------------------------------------------------------------- numbers

create or replace function public.enquiry_numbers()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with live as (
    select id, created_at, stage, quote_value, coalesce(nullif(fields ->> 'project_type', ''), 'other') as type
    from public.form_submissions
    where form = 'contact' and deleted_at is null
  ),
  recent as (select * from live where created_at > now() - interval '12 months'),
  -- The last time it left New, so a move that was undone doesn't count
  responses as (
    select r.id, max(l.at) - r.created_at as took
    from recent r join public.audit_log l on l.table_name = 'form_submissions' and l.row_id = r.id::text
    where r.stage <> 'new' and l.before ->> 'stage' = 'new' and l.after ->> 'stage' in ('contacted', 'quoted', 'won')
    group by r.id, r.created_at
  ),
  won_now as (
    select w.id, w.quote_value
    from live w join public.audit_log l on l.table_name = 'form_submissions' and l.row_id = w.id::text
    where w.stage = 'won' and l.after ->> 'stage' = 'won' and l.before ->> 'stage' is distinct from 'won'
    group by w.id, w.quote_value
    having max(l.at) >= date_trunc('month', now() at time zone 'Australia/Sydney') at time zone 'Australia/Sydney'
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
    'types', (select coalesce(jsonb_object_agg(type, n), '{}') from (select type, count(*) as n from recent group by type) t),
    'pipeline', (select coalesce(sum(quote_value), 0) from live where stage = 'quoted'),
    'quoted', (select count(*) from live where stage = 'quoted'),
    'quoted_blank', (select count(*) from live where stage = 'quoted' and quote_value is null),
    'won_this_month', (select count(*) from won_now),
    'won_this_month_value', (select coalesce(sum(quote_value), 0) from won_now),
    'average_job', (select avg(quote_value) from recent where stage = 'won')
  );
$$;
