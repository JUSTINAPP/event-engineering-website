-- Fixes from trying to break /admin. Nothing is removed, and no record changes.

-- ---------------------------------------------------------------- saving twice

-- The browser gives each new job and note an id of its own. If the connection drops
-- and it's sent again, it's the same one, not a second one.
alter table public.projects add column request_id uuid unique;
alter table public.enquiry_notes add column request_id uuid unique;
comment on column public.projects.request_id is 'Stops a new job being added twice when the connection drops.';
comment on column public.enquiry_notes.request_id is 'Stops a note being added twice when the connection drops.';
grant insert (request_id) on public.enquiry_notes to authenticated;

-- ---------------------------------------------------------------- restoring

-- As in 20261205000002_safety_nets.sql, plus the part about links.
create or replace function public.restore_version(change_id bigint, undo boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  change public.audit_log;
  version jsonb;
  cols text;
  found_rows integer;
  link record;
  still_there boolean;
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  select * into change from public.audit_log where id = change_id;
  if not found then
    return false;
  end if;

  -- Hold the record, so nobody changes it between the check and the update
  execute format('select 1 from public.%I where id::text = $1 for update', change.table_name) using change.row_id;
  get diagnostics found_rows = row_count;
  if found_rows = 0 then
    return false;
  end if;

  if undo then
    if exists (
      select 1 from public.audit_log
      where table_name = change.table_name and row_id = change.row_id and id > change_id
    ) then
      return false;
    end if;
    -- Undoing "added" puts it in the bin
    version := coalesce(change.before, change.after || jsonb_build_object('deleted_at', now()));
  else
    version := change.after || '{"deleted_at": null}';
  end if;
  if version is null then
    return false;
  end if;

  -- What it was linked to may be gone for good: a job, or someone who has left
  for link in
    select a.attname as col, c.confrelid::regclass as target, k.attname as key
    from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute k on k.attrelid = c.confrelid and k.attnum = c.confkey[1]
    where c.conrelid = format('public.%I', change.table_name)::regclass
      and c.contype = 'f' and cardinality(c.conkey) = 1 and not a.attnotnull
  loop
    execute format('select exists (select 1 from %s where %I::text = $1)', link.target, link.key) into still_there using version ->> link.col;
    if version ->> link.col is not null and not still_there then
      version := version || jsonb_build_object(link.col, null);
    end if;
  end loop;

  -- Columns added since that version keep what they have now
  select string_agg(quote_ident(attname), ', ') into cols
  from pg_attribute
  where attrelid = format('public.%I', change.table_name)::regclass
    and attnum > 0 and not attisdropped and attgenerated = ''
    and attname <> all (array['id', 'created_at', 'updated_at', 'modified_at'])
    and version ? attname::text;
  execute format(
    'update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(t, $1)) where t.id::text = $2',
    change.table_name, cols
  ) using version, change.row_id;
  return true;
end;
$$;

-- ---------------------------------------------------------------- accents

-- "José" -> "Jose", so either finds the other.
create function public.no_accents(words text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(normalize(words, nfd), '[\u0300-\u036f]', '', 'g');
$$;

create or replace function public.search_words(words text)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select to_tsvector('pg_catalog.simple', coalesce(public.no_accents(words), '')) || to_tsvector('pg_catalog.english', coalesce(public.no_accents(words), ''));
$$;

-- As in 20261205000004_job_search.sql, but without the accents.
create or replace function public.search_query(q text)
returns table (query tsquery, words text[])
language plpgsql
stable
set search_path = ''
as $$
declare
  typed text := ' ' || regexp_replace(lower(public.no_accents(q)), '[^[:alnum:]]+', ' ', 'g') || ' ';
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

update public.job_search s set doc = public.job_doc(p, s.description) from public.projects p where p.id = s.project_id;
