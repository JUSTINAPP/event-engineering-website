-- Job search, for /admin and the phone app:  search_jobs() and similar_jobs().
--
-- Only adds to what's there. Staff only: both run as the person asking, so the
-- database's usual rules decide what they can see.

-- ---------------------------------------------------------------- synonyms

-- Words that mean the same when searching. Add a row in the Supabase dashboard to add more.
create table public.search_synonyms (
  id bigint generated always as identity primary key,
  words text[] not null
);
comment on table public.search_synonyms is 'Each row is a set of words (or phrases) that find each other.';
insert into public.search_synonyms (words) values
  ('{suspended,suspension,hanging,hung,aerial}'),
  ('{freestanding,free-standing}'),
  ('{inflatable,inflated,blow-up}'),
  ('{temporary,pop-up}'),
  ('{indoor,indoors,inside,interior}'),
  ('{outdoor,outdoors,outside,exterior}'),
  ('{large,big,giant,huge}'),
  ('{timber,wood,wooden,plywood}'),
  ('{aluminium,aluminum}'),
  ('{acrylic,perspex}'),
  ('{car,vehicle}'),
  ('{film,movie}'),
  ('{tv,television}'),
  ('{mca,museum of contemporary art}'),
  ('{qvb,queen victoria building}');

alter table public.search_synonyms enable row level security;
revoke all on public.search_synonyms from anon, authenticated;
grant select on public.search_synonyms to authenticated;
create policy "Staff can read the synonyms" on public.search_synonyms
  for select to authenticated using ((select public.is_staff()));

-- ---------------------------------------------------------------- what's searched

-- Each word as typed, for matching half-typed words, and its stem ("rigged" is "rig").
create function public.search_words(words text)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select to_tsvector('pg_catalog.simple', coalesce(words, '')) || to_tsvector('pg_catalog.english', coalesce(words, ''));
$$;

-- The text of a job's page, without the code around it or the sections every page has.
create function public.page_text(sections jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    replace(replace(replace(
      regexp_replace(string_agg(html, ' '), '<[^>]*>', ' ', 'g'),
    '&apos;', ''''), '&nbsp;', ' '), '&amp;', '&'),
    '\s+', ' ', 'g'))
  from (
    select b #>> '{}' as html
    from jsonb_path_query(sections, '$[*] ? (!exists (@.role)).rows[*].columns[*].blocks[*].html') b
  ) t;
$$;

create table public.job_search (
  project_id bigint primary key references public.projects (id) on delete cascade,
  description text not null,
  doc tsvector not null
);
comment on table public.job_search is 'What search_jobs() looks through. Kept up to date by a trigger.';
alter table public.job_search enable row level security;
revoke all on public.job_search from anon, authenticated;
grant select on public.job_search to authenticated;
create policy "Staff can read" on public.job_search for select to authenticated using ((select public.is_staff()));

create function public.job_doc(p public.projects, description text)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select setweight(public.search_words(p.title), 'A')
    || setweight(public.search_words(concat_ws(' ',
      p.client, p.location, p.year, p.duration,
      replace(array_to_string(p.types || p.structure_types || p.settings || p.materials, ' '), '-', ' '),
      (select string_agg(concat_ws(' ', x.venue, x.suburb, x.state, x.country), ' ')
        from jsonb_to_recordset(p.places) as x (venue text, suburb text, state text, country text))
    )), 'B')
    || setweight(public.search_words(description), 'C');
$$;

create function public.index_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  description text := coalesce(public.page_text(new.sections), '');
begin
  insert into public.job_search (project_id, description, doc) values (new.id, description, public.job_doc(new, description))
    on conflict (project_id) do update set description = excluded.description, doc = excluded.doc;
  return null;
end;
$$;
create trigger index_job after insert or update on public.projects for each row execute function public.index_job();

-- The jobs already here.
insert into public.job_search (project_id, description, doc)
  select p.id, d, public.job_doc(p, d)
  from public.projects p, lateral (select coalesce(public.page_text(p.sections), '') as d) t;

-- What a job can be filtered by, like "structure:suspended" or "client:Mandylights".
create function public.job_facets(p public.projects)
returns text[]
language sql
stable
set search_path = ''
as $$
  select array(
    select 'type:' || t from unnest(p.types) t
    union all select 'structure:' || t from unnest(p.structure_types) t
    union all select 'setting:' || t from unnest(p.settings) t
    union all select 'duration:' || p.duration where p.duration is not null
    union all select 'scale:' || public.job_scale(p.size_m) where p.size_m is not null
    union all select 'material:' || t from unnest(p.materials) t
    union all select 'client:' || c.name from public.project_clients l join public.clients c on c.id = l.client_id where l.project_id = p.id
    union select 'place:' || coalesce(nullif(l.state, ''), l.country) from public.project_locations pl join public.locations l on l.id = pl.location_id
      where pl.project_id = p.id and (l.state <> '' or l.country <> '')
    union all select 'year:' || p.year where p.year is not null
  );
$$;

-- ---------------------------------------------------------------- search

-- Every word has to match. Each can be half typed, another form of the word, or a synonym.
create function public.search_query(q text)
returns table (query tsquery, words text[])
language plpgsql
stable
set search_path = ''
as $$
declare
  typed text := ' ' || regexp_replace(lower(q), '[^[:alnum:]]+', ' ', 'g') || ' ';
  list text[];
  swap record;
  w text;
  stem tsquery;
  same text[];
begin
  -- Phrases first: "museum of contemporary art" is searched as "mca"
  for swap in
    select ' ' || regexp_replace(lower(p), '[^[:alnum:]]+', ' ', 'g') || ' ' as phrase,
      (select min(lower(m)) from unnest(s.words) m where m !~ '[^[:alnum:]]') as word
    from public.search_synonyms s, unnest(s.words) p
    where p ~ '[^[:alnum:]]'
  loop
    typed := replace(typed, swap.phrase, ' ' || coalesce(swap.word, btrim(swap.phrase)) || ' ');
  end loop;

  list := array(select t from regexp_split_to_table(btrim(typed), ' ') t where t <> '');
  words := '{}';
  foreach w in array list loop
    stem := plainto_tsquery('pg_catalog.english', w);
    -- "the", "of" and so on
    continue when numnode(stem) = 0 and cardinality(list) > 1;
    same := array(
      select distinct lower(s) from public.search_synonyms y, unnest(y.words) s
      where exists (
        select 1 from unnest(y.words) m
        where plainto_tsquery('pg_catalog.english', m) = stem or (length(w) >= 4 and lower(m) like w || '%')
      )
    );
    stem := to_tsquery('pg_catalog.simple', w || ':*') || stem;
    select coalesce(stem || string_agg(phraseto_tsquery('pg_catalog.english', s)::text, ' | ')::tsquery, stem) into stem from unnest(same) s;
    query := case when query is null then stem else query && stem end;
    -- Stems too ("hang" from "hanging"), but not the parts of phrases
    words := words || w || same
      || tsvector_to_array(to_tsvector('pg_catalog.english', w || ' ' || coalesce((select string_agg(s, ' ') from unnest(same) s where s !~ '[^[:alnum:]]'), '')));
  end loop;
  words := array(select distinct regexp_replace(x, '[^[:alnum:] -]', '', 'g') from unnest(words) x where x ~ '[[:alnum:]]');
  return next;
end;
$$;

-- Search and filter jobs. Returns:
--   total   how many jobs match
--   words   what to highlight: any word starting with one of these
--   counts  how many of those jobs have each filter, e.g. {"structure:suspended": 4}
--   jobs    the first max_rows of them
-- filters are from counts, and a job has to have them all. sort is best, newest, oldest or title.
create function public.search_jobs(q text default '', filters text[] default '{}', sort text default 'best', max_rows integer default 50)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with s as materialized (select * from public.search_query(q)),
  found as materialized (
    select p.id, p.title, p.published_at, f.facets,
      coalesce(p.start_date, make_date(p.year, 12, 31), p.published_at::date) as day,
      case when s.query is null then 0 else ts_rank(x.doc, s.query) end as rank
    from s
      cross join public.projects p
      join public.job_search d on d.project_id = p.id
      -- The scale isn't saved with the job, so a change to scale_limits shows straight away
      cross join lateral (select d.doc || setweight(public.search_words(public.job_scale(p.size_m)), 'B') as doc) x
      cross join lateral (select public.job_facets(p) as facets) f
    where p.deleted_at is null
      and f.facets @> filters
      and (s.query is null or x.doc @@ s.query)
  ),
  top as (
    select id, row_number() over (
      order by
        case when sort = 'best' then rank end desc nulls last,
        case when sort = 'newest' then day end desc nulls last,
        case when sort = 'oldest' then day end nulls last,
        case when sort = 'title' then lower(title) end,
        published_at desc, id
    ) as n
    from found
    order by n limit max_rows
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'words', (select words from s),
    'counts', (select coalesce(jsonb_object_agg(facet, n), '{}') from (select facet, count(*) as n from found, unnest(facets) facet group by facet) c),
    'jobs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'client', p.client, 'location', p.location, 'year', p.year, 'types', p.types,
        'checked', p.checked, 'show_on_website', p.show_on_website,
        'image', coalesce(nullif(split_part(p.featured_image ->> 'srcSet', ' ', 1), ''), p.featured_image ->> 'src'),
        -- Where the description mentions it
        'extract', case
          when at.pos > 50 then '…' || regexp_replace(substr(d.description, at.pos - 50, 230), '^\S*\s', '')
          when at.pos > 0 then substr(d.description, 1, 230)
        end,
        'edited', (
          select jsonb_build_object('at', a.at, 'action', a.action, 'user_name', a.user_name) from public.audit_log a
          where a.table_name = 'projects' and a.row_id = p.id::text order by a.id desc limit 1
        )
      ) order by top.n), '[]')
      from top
        join public.projects p on p.id = top.id
        join public.job_search d on d.project_id = p.id
        cross join s
        cross join lateral (
          select case when s.query is null then 0 else regexp_instr(d.description, '\m(' || array_to_string(s.words, '|') || ')', 1, 1, 0, 'i') end as pos
        ) at
    )
  );
$$;

-- Jobs with the most in common with this one. Sharing something rare counts for more
-- than sharing something most jobs have.
create function public.similar_jobs(job bigint, max_rows integer default 6)
returns table (id bigint, title text, year integer, image text, shared text[])
language sql
stable
set search_path = ''
as $$
  with f as materialized (
    select p.id, facet from public.projects p, unnest(public.job_facets(p)) facet
    where p.deleted_at is null and facet not like 'year:%'
  ),
  weights as (
    select facet, ln((select count(distinct f.id) from f)::numeric / count(*)) as weight from f group by facet
  )
  select p.id, p.title, p.year,
    coalesce(nullif(split_part(p.featured_image ->> 'srcSet', ' ', 1), ''), p.featured_image ->> 'src'),
    array_agg(f.facet order by w.weight desc, f.facet)
  from f
    join weights w using (facet)
    join public.projects p on p.id = f.id
  where f.id <> job and f.facet in (select facet from f where f.id = job)
  group by p.id
  order by sum(w.weight) desc, p.published_at desc
  limit max_rows;
$$;

revoke execute on function public.search_jobs(text, text[], text, integer), public.similar_jobs(bigint, integer),
  public.search_query(text), public.job_facets(public.projects), public.job_scale(numeric) from public, anon;
grant execute on function public.search_jobs(text, text[], text, integer), public.similar_jobs(bigint, integer),
  public.search_query(text), public.job_facets(public.projects), public.job_scale(numeric) to authenticated, service_role;
