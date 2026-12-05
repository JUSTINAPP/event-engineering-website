-- Engineering tags, clients and locations for jobs.
--
-- Only adds to what's there: no existing column, rule or row changes.
--
-- Staff only ever edit the job itself (projects.client, projects.places and the
-- tags below), so its history, undo and bin cover everything here. Triggers keep
-- the clients and locations tables matching the jobs.
--
-- Like the other job details, anyone can read these columns for jobs shown on the
-- website. The new tables are staff only.

alter table public.projects
  add column structure_types text[] not null default '{}'
    check (structure_types <@ array['suspended', 'freestanding', 'inflatable', 'rigging', 'other']::text[]),
  add column settings text[] not null default '{}' check (settings <@ array['indoor', 'outdoor']::text[]),
  add column duration text check (duration in ('temporary', 'permanent')),
  add column size_m numeric check (size_m > 0),
  add column materials text[] not null default '{}',
  -- [{ "venue", "suburb", "state", "country" }]. state is for Australia; country is for everywhere else.
  add column places jsonb not null default '[]' check (jsonb_typeof(places) = 'array'),
  add column checked text[] not null default '{}';

comment on column public.projects.size_m is 'Largest dimension in metres. Small, medium or large comes from scale_limits.';
comment on column public.projects.location is 'The location as the website shows it. places has it in parts.';
comment on column public.projects.checked is 'Details staff have checked, so "Needs details" stops asking, even if they''re blank.';

-- ---------------------------------------------------------------- scale
-- THE PLACE TO CHANGE WHAT SMALL, MEDIUM AND LARGE MEAN. Edit the one row here (in the
-- Supabase dashboard) and every job and filter follows. Nothing else has these numbers.

create table public.scale_limits (
  only_row boolean primary key default true check (only_row),
  small_under numeric not null,
  large_over numeric not null,
  check (small_under <= large_over)
);
comment on table public.scale_limits is 'Metres. Small is under small_under, large is over large_over, medium is between.';
insert into public.scale_limits (small_under, large_over) values (3, 10);

alter table public.scale_limits enable row level security;
revoke all on public.scale_limits from anon, authenticated;
grant select on public.scale_limits to authenticated;
create policy "Staff can read the scale limits" on public.scale_limits
  for select to authenticated using ((select public.is_staff()));

create function public.job_scale(metres numeric)
returns text
language sql
stable
set search_path = ''
as $$
  select case when metres < small_under then 'small' when metres > large_over then 'large' when metres is not null then 'medium' end
  from public.scale_limits;
$$;

-- ---------------------------------------------------------------- clients and locations

create table public.clients (
  id bigint generated always as identity primary key,
  name text not null
);
create unique index clients_name_idx on public.clients (lower(name));
comment on table public.clients is 'Every client, once each. Follows projects.client, where several are separated by semicolons.';

create table public.project_clients (
  project_id bigint not null references public.projects (id) on delete cascade,
  client_id bigint not null references public.clients (id),
  primary key (project_id, client_id)
);
create index project_clients_client_id_idx on public.project_clients (client_id);

create table public.locations (
  id bigint generated always as identity primary key,
  venue text not null,
  suburb text not null,
  state text not null,
  country text not null
);
create unique index locations_place_idx on public.locations (lower(venue), lower(suburb), lower(state), lower(country));
comment on table public.locations is 'Every location, once each. Follows projects.places.';

create table public.project_locations (
  project_id bigint not null references public.projects (id) on delete cascade,
  location_id bigint not null references public.locations (id),
  primary key (project_id, location_id)
);
create index project_locations_location_id_idx on public.project_locations (location_id);

-- Staff can read them. Only the triggers below write to them.
do $$
declare
  t text;
begin
  foreach t in array array['clients', 'project_clients', 'locations', 'project_locations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Staff can read" on public.%I for select to authenticated using ((select public.is_staff()))', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- keeping them matched

-- Before a job is saved: tidy what was typed, and use the spelling other jobs use
-- ("mandylights" becomes "Mandylights"), so duplicates don't come back.
create function public.tidy_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.client is distinct from old.client then
    select string_agg(
      coalesce(
        (
          select c.name from public.clients c
          where lower(c.name) = lower(t.name)
            and exists (select 1 from public.project_clients l where l.client_id = c.id and l.project_id <> new.id)
        ),
        t.name
      ),
      '; ' order by t.n
    ) into new.client
    from (
      select distinct on (lower(btrim(name))) btrim(name) as name, n
      from regexp_split_to_table(new.client, ';') with ordinality as s (name, n)
      where btrim(name) <> ''
      order by lower(btrim(name)), n
    ) t;
  end if;

  select coalesce(array_agg(distinct lower(btrim(m)) order by lower(btrim(m))), '{}') into new.materials
  from unnest(new.materials) m where btrim(m) <> '';

  select coalesce(jsonb_agg(t.place order by t.n), '[]') into new.places
  from (
    select min(n) as n, place
    from jsonb_array_elements(new.places) with ordinality as p (v, n),
      lateral (
        select jsonb_build_object(
          'venue', btrim(coalesce(v ->> 'venue', '')),
          'suburb', btrim(coalesce(v ->> 'suburb', '')),
          'state', btrim(coalesce(v ->> 'state', '')),
          'country', btrim(coalesce(v ->> 'country', ''))
        ) as place
      ) x
    where place <> '{"venue": "", "suburb": "", "state": "", "country": ""}'
    group by place
  ) t;
  return new;
end;
$$;
create trigger tidy_job before insert or update of client, materials, places on public.projects
  for each row execute function public.tidy_job();

create function public.link_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  names text[] := array(select btrim(n) from regexp_split_to_table(new.client, ';') n where btrim(n) <> '');
begin
  insert into public.clients (name) select unnest(names)
    on conflict (lower(name)) do update set name = excluded.name where clients.name <> excluded.name;
  insert into public.project_clients (project_id, client_id)
    select new.id, c.id from public.clients c where lower(c.name) in (select lower(n) from unnest(names) n)
    on conflict do nothing;
  delete from public.project_clients l using public.clients c
    where l.project_id = new.id and c.id = l.client_id and lower(c.name) not in (select lower(n) from unnest(names) n);

  insert into public.locations (venue, suburb, state, country)
    select p.venue, p.suburb, p.state, p.country
    from jsonb_to_recordset(new.places) as p (venue text, suburb text, state text, country text)
    on conflict do nothing;
  insert into public.project_locations (project_id, location_id)
    select new.id, l.id
    from jsonb_to_recordset(new.places) as p (venue text, suburb text, state text, country text)
    join public.locations l on (lower(l.venue), lower(l.suburb), lower(l.state), lower(l.country))
      = (lower(p.venue), lower(p.suburb), lower(p.state), lower(p.country))
    on conflict do nothing;
  delete from public.project_locations pl using public.locations l
    where pl.project_id = new.id and l.id = pl.location_id and not exists (
      select 1 from jsonb_to_recordset(new.places) as p (venue text, suburb text, state text, country text)
      where (lower(l.venue), lower(l.suburb), lower(l.state), lower(l.country))
        = (lower(p.venue), lower(p.suburb), lower(p.state), lower(p.country))
    );
  return null;
end;
$$;
create trigger link_job after insert or update of client, places on public.projects
  for each row execute function public.link_job();

-- A client or location no job has any more goes away, so corrected typos aren't suggested.
create function public.drop_unused()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'project_clients' then
    delete from public.clients c where c.id = old.client_id
      and not exists (select 1 from public.project_clients l where l.client_id = c.id);
  else
    delete from public.locations c where c.id = old.location_id
      and not exists (select 1 from public.project_locations l where l.location_id = c.id);
  end if;
  return null;
end;
$$;
create trigger drop_unused after delete on public.project_clients for each row execute function public.drop_unused();
create trigger drop_unused after delete on public.project_locations for each row execute function public.drop_unused();

-- The clients of the jobs already here.
insert into public.clients (name)
  select distinct on (lower(btrim(n))) btrim(n)
  from public.projects, regexp_split_to_table(client, ';') n
  where btrim(n) <> '' order by lower(btrim(n));
insert into public.project_clients (project_id, client_id)
  select distinct p.id, c.id
  from public.projects p, regexp_split_to_table(p.client, ';') n, public.clients c
  where lower(c.name) = lower(btrim(n));
