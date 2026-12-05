-- Fixes from Vercel's security review. Only adds rules and functions: no record changes.

-- ---------------------------------------------------------------- bin dates

-- Things are deleted for good 30 days after they're binned, so the binned date has to be true.
-- The database stamps it, and refuses a date that's been made up or changed afterwards.
create function public.stamp_bin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.deleted_at is not distinct from old.deleted_at then
    return new;
  end if;
  -- Taking it out of the bin
  if new.deleted_at is null then
    return new;
  end if;
  -- Anything sending "now" is a few seconds out at most
  if abs(extract(epoch from new.deleted_at - now())) > 3600 then
    if tg_op = 'UPDATE' and old.deleted_at is not null then
      raise exception 'When something was binned can''t be changed' using errcode = '42501';
    end if;
    raise exception 'Things are binned as of now: the binned date can''t be set' using errcode = '42501';
  end if;
  -- Binning something that's already in the bin keeps when it first went in
  new.deleted_at := case when tg_op = 'UPDATE' then coalesce(old.deleted_at, now()) else now() end;
  return new;
end;
$$;
revoke execute on function public.stamp_bin() from public, anon, authenticated, service_role;

-- Every table with a bin, and every one added later with protect_table()
do $$
declare
  t regclass;
begin
  for t in select tgrelid::regclass from pg_trigger where tgname = 'bin_first' loop
    execute format('create trigger stamp_bin before insert or update of deleted_at on %s for each row execute function public.stamp_bin()', t);
  end loop;
end;
$$;

-- As in 20261205000002_safety_nets.sql, plus stamp_bin.
create or replace function public.protect_table(tbl regclass, private boolean default false)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('alter table %s add column deleted_at timestamptz', tbl);
  execute format('comment on column %s.deleted_at is %L', tbl, 'When it was put in the bin. Deleted for good 30 days later.');
  -- So the version from before the first logged change can be restored too
  execute format(
    'insert into public.audit_log (table_name, row_id, action, after)
      select %L, t.id::text, ''start'', to_jsonb(t) from %s t',
    (select relname from pg_class where oid = tbl), tbl
  );
  execute format(
    'create trigger log_change after insert or update or delete on %s for each row execute function public.log_change(%L)',
    tbl, case when private then 'private' else '' end
  );
  execute format('create trigger bin_first before delete on %s for each row execute function public.bin_first()', tbl);
  execute format('create trigger stamp_bin before insert or update of deleted_at on %s for each row execute function public.stamp_bin()', tbl);
  execute format('create trigger bin_first_truncate before truncate on %s for each statement execute function public.bin_first()', tbl);
  -- Restrictive: applies on top of the table's other rules, so the public never sees what's in the bin.
  execute format(
    'create policy "Only staff see the bin" on %s as restrictive for select to anon, authenticated
      using (deleted_at is null or (select public.is_staff()))',
    tbl
  );
end;
$$;
revoke execute on function public.protect_table(regclass, boolean) from public, anon, authenticated, service_role;

-- As in 20261205000007_edge_cases.sql, plus the binned date.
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

  -- A version from the bin goes back in the bin as of now, so it gets its full 30 days
  if version ->> 'deleted_at' is not null then
    version := version || jsonb_build_object('deleted_at', now());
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

-- ---------------------------------------------------------------- uploads from the enquiry form

-- How many upload links each visitor has had. `visitor` is a keyed hash of their IP address,
-- not the address. Only the secret key can read or write it.
create table public.upload_links (
  id bigint generated always as identity primary key,
  visitor text not null,
  files integer not null check (files > 0),
  at timestamptz not null default now()
);
create index upload_links_at_idx on public.upload_links (at);
create index upload_links_visitor_idx on public.upload_links (visitor, at);
comment on table public.upload_links is 'Upload links the enquiry form has given out, to limit them. Kept 2 days.';
alter table public.upload_links enable row level security;
revoke all on public.upload_links from anon, authenticated;
grant all on public.upload_links to service_role;

-- Whether this visitor may have links for `files` more files. Records them if so.
-- Both limits count the last 24 hours.
create function public.allow_uploads(visitor text, files integer, per_visitor integer, per_day integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  -- One at a time, so two requests can't both squeeze under a limit
  perform pg_advisory_xact_lock(hashtext('public.upload_links'));
  if files < 1
    or (select coalesce(sum(u.files), 0) from public.upload_links u where u.visitor = allow_uploads.visitor and u.at > now() - interval '1 day') + files > per_visitor
    or (select coalesce(sum(u.files), 0) from public.upload_links u where u.at > now() - interval '1 day') + files > per_day
  then
    return false;
  end if;
  insert into public.upload_links (visitor, files) values (allow_uploads.visitor, allow_uploads.files);
  return true;
end;
$$;

-- Files in the enquiry-files bucket that no enquiry or staff note has, uploaded over `older_than` ago:
-- a form that was never sent, or an attachment that failed. The daily clean-up deletes them.
create function public.unclaimed_uploads(older_than interval default '1 day')
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'enquiry-files'
    and o.created_at < now() - older_than
    and not exists (select 1 from public.form_submissions s where o.name = any (s.files))
    and not exists (select 1 from public.enquiry_files f where f.path = o.name)
  order by o.name
  limit 1000;
$$;

revoke execute on function public.allow_uploads(text, integer, integer, integer), public.unclaimed_uploads(interval) from public, anon, authenticated;
grant execute on function public.allow_uploads(text, integer, integer, integer), public.unclaimed_uploads(interval) to service_role;
