-- Stage 2, Project Finder (docs/stage-2.md): staff pick up to three public jobs and a
-- note, and send a link to a clean public page. Opens of that page are counted.
--
-- Only adds to what's there.

-- ---------------------------------------------------------------- tables

create table public.shares (
  id bigint generated always as identity primary key,
  -- So a retry or a double tap makes one share, not two
  request_id uuid not null unique,
  -- The link's secret part: 122 random bits
  code text not null unique default replace(gen_random_uuid()::text, '-', '') check (code ~ '^[0-9a-f]{32}$'),
  -- Who it's for. Only staff see it.
  label text not null default '' check (length(label) <= 80),
  -- Shown at the top of the page
  note text not null default '' check (length(note) <= 1000),
  -- In the order they were picked
  job_ids bigint[] not null check (cardinality(job_ids) between 1 and 3),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
comment on table public.shares is 'Links to a page of up to three public jobs and a note (/share/<code>/). Made with create_share().';

create table public.share_opens (
  id bigint generated always as identity primary key,
  share_id bigint not null references public.shares (id) on delete cascade,
  -- Only when: no address, browser or cookie
  at timestamptz not null default now()
);
create index share_opens_share_id_idx on public.share_opens (share_id);
comment on table public.share_opens is 'Each time a share page was opened in a browser, by someone other than staff. Added by record_share_open().';

alter table public.shares enable row level security;
alter table public.share_opens enable row level security;
revoke all on public.shares, public.share_opens from anon, authenticated;

create policy "Staff can read" on public.shares for select to authenticated using ((select public.is_staff()));
create policy "Staff can edit" on public.shares for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "Staff can read" on public.share_opens for select to authenticated using ((select public.is_staff()));
grant select on public.shares, public.share_opens to authenticated;
select public.protect_table('public.shares');
-- A share isn't changed after it's sent: it's withdrawn (binned) and a new one made
grant update (deleted_at) on public.shares to authenticated;

-- ---------------------------------------------------------------- functions

-- Make a share of 1 to 3 jobs on the public website, and return its code. A retry
-- with the same request_id returns the same code. Staff only.
create function public.create_share(request_id uuid, label text, note text, job_ids bigint[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  jobs bigint[] := array(select distinct j from unnest(job_ids) j where j is not null);
  made text;
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  select s.code into made from public.shares s where s.request_id = create_share.request_id;
  if found then
    return made;
  end if;
  if cardinality(jobs) not between 1 and 3 or cardinality(jobs) <> cardinality(job_ids) then
    raise exception 'Pick 1 to 3 different jobs' using errcode = '22023';
  end if;
  if (select count(*) from public.projects p where p.id = any(jobs) and p.published and p.show_on_website and p.deleted_at is null) <> cardinality(jobs) then
    raise exception 'Only jobs on the website can be shared' using errcode = '22023';
  end if;
  insert into public.shares (request_id, label, note, job_ids)
  values (create_share.request_id, btrim(coalesce(label, '')), btrim(coalesce(note, '')), job_ids)
  on conflict on constraint shares_request_id_key do nothing
  returning code into made;
  -- Someone else's retry got there first
  if made is null then
    select s.code into made from public.shares s where s.request_id = create_share.request_id;
  end if;
  return made;
end;
$$;

-- What a share page shows: the note, and for each job still on the website only what
-- its public page shows. Null if there's no such share, or it's withdrawn.
create function public.share_page(code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'note', s.note,
    'jobs', coalesce(jsonb_agg(jsonb_build_object(
      'title', p.title, 'excerpt', p.excerpt, 'path', p.path, 'image', p.featured_image
    ) order by array_position(s.job_ids, p.id)) filter (where p.id is not null), '[]')
  )
  from public.shares s
    left join public.projects p on p.id = any(s.job_ids) and p.published and p.show_on_website and p.deleted_at is null
  where s.code = share_page.code and s.deleted_at is null
  group by s.id;
$$;

-- Count an open of a share page. Staff looking at their own links don't count.
-- True if it was counted.
create function public.record_share_open(code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_staff() then
    return false;
  end if;
  insert into public.share_opens (share_id)
  select s.id from public.shares s where s.code = record_share_open.code and s.deleted_at is null;
  return found;
end;
$$;

-- Shares for the finder, newest first, with their opens and job titles. As the
-- signed-in person, so only staff see any.
create function public.list_shares(max_rows integer default 50)
returns table (
  id bigint, code text, label text, note text, created_at timestamptz, created_by text,
  jobs text[], opens integer, first_opened_at timestamptz, last_opened_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.code, s.label, s.note, s.created_at, st.name,
    array(select p.title from unnest(s.job_ids) with ordinality j(id, n) join public.projects p on p.id = j.id order by j.n),
    count(o.id)::integer, min(o.at), max(o.at)
  from public.shares s
    left join public.staff_names() st on st.user_id = s.created_by
    left join public.share_opens o on o.share_id = s.id
  where s.deleted_at is null
  group by s.id, st.name
  order by s.created_at desc, s.id desc
  limit max_rows;
$$;

revoke execute on function public.create_share(uuid, text, text, bigint[]), public.share_page(text),
  public.record_share_open(text), public.list_shares(integer) from public, anon, authenticated;
grant execute on function public.create_share(uuid, text, text, bigint[]), public.list_shares(integer) to authenticated;
-- The public page and its open count: anyone with the link
grant execute on function public.share_page(text), public.record_share_open(text) to anon, authenticated, service_role;
