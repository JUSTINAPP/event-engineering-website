-- Safety nets for everything staff can edit: a history nobody can change, undo,
-- and a bin instead of deleting.
--
-- Only adds to what's there: no existing column, rule or row changes.
--
-- To cover a new table, run:  select public.protect_table('public.<table>');
-- It needs an `id` column. tests/safety-nets.test.ts fails if staff can edit a
-- table that isn't covered.

-- The name shown in the history. Without one, the start of their email address is used.
alter table public.staff add column name text;

-- ---------------------------------------------------------------- history

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  table_name text not null,
  row_id text not null,
  -- 'start': how a record was when its table's history began
  action text not null check (action in ('start', 'add', 'change', 'bin', 'restore', 'delete')),
  -- Who did it. Blank for the website's forms and for scripts. Not linked to
  -- auth.users, so the history outlives their login.
  user_id uuid,
  user_name text,
  -- The whole row before and after
  before jsonb,
  after jsonb
);
create index audit_log_row_idx on public.audit_log (table_name, row_id, id desc);
comment on table public.audit_log is 'Every change to the tables staff can edit. Written by triggers only.';

-- Staff can read it. Nobody can write to it, not even the secret key.
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated, service_role;
grant select on public.audit_log to authenticated, service_role;
create policy "Staff can read the history" on public.audit_log
  for select to authenticated using ((select public.is_staff()));

-- The owner (the Supabase dashboard) isn't held back by grants, so this stops
-- edits made there by mistake. Only log_change() below gets through, when it
-- erases a deleted enquiry.
create function public.keep_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() < 2 then
    raise exception 'The history can''t be changed';
  end if;
  return null;
end;
$$;
create trigger keep_history before update or delete or truncate on public.audit_log
  for each statement execute function public.keep_history();

-- Security definer, so it can write to audit_log for people who can't.
create function public.log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  record_id text := coalesce(new_row, old_row) ->> 'id';
  stamps text[] := array['updated_at', 'modified_at'];
  person uuid := auth.uid();
  bin_entry bigint;
begin
  -- Saved without changing anything
  if tg_op = 'UPDATE' and old_row - stamps = new_row - stamps then
    return null;
  end if;

  -- Deleting a private record for good also erases what it said from the
  -- history. All that's left is who put it in the bin, and when.
  if tg_op = 'DELETE' and tg_argv[0] = 'private' then
    select max(id) into bin_entry from public.audit_log
      where table_name = tg_table_name and row_id = record_id and action = 'bin';
    delete from public.audit_log
      where table_name = tg_table_name and row_id = record_id and id is distinct from bin_entry;
    update public.audit_log set before = null, after = null where id = bin_entry;
    return null;
  end if;

  insert into public.audit_log (table_name, row_id, action, user_id, user_name, before, after)
  values (
    tg_table_name,
    record_id,
    case
      when tg_op = 'INSERT' then 'add'
      when tg_op = 'DELETE' then 'delete'
      when old_row ->> 'deleted_at' is null and new_row ->> 'deleted_at' is not null then 'bin'
      when old_row ->> 'deleted_at' is not null and new_row ->> 'deleted_at' is null then 'restore'
      else 'change'
    end,
    person,
    (
      select coalesce(s.name, split_part(u.email, '@', 1))
      from auth.users u left join public.staff s on s.user_id = u.id
      where u.id = person
    ),
    old_row,
    new_row
  );
  return null;
end;
$$;

-- The latest change to each record, for "last edited by".
create view public.last_edits
with (security_invoker = true)
as
  select distinct on (table_name, row_id) id, table_name, row_id, at, action, user_id, user_name
  from public.audit_log
  order by table_name, row_id, id desc;
revoke all on public.last_edits from anon, authenticated, service_role;
grant select on public.last_edits to authenticated, service_role;

-- ---------------------------------------------------------------- bin

-- Records can only be deleted for good from the bin, and never all at once.
create function public.bin_first()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.deleted_at is not null then
      return old;
    end if;
  end if;
  raise exception 'Put records in the bin first, by setting deleted_at';
end;
$$;

-- `private`: erase a record's contents from the history once it's deleted for good.
create function public.protect_table(tbl regclass, private boolean default false)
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

select public.protect_table('public.projects');
select public.protect_table('public.media');
select public.protect_table('public.form_submissions', private => true);

-- Staff can put enquiries in the bin and take them out, but still can't change what they say.
create policy "Staff can bin submissions" on public.form_submissions
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
grant update (deleted_at) on public.form_submissions to authenticated;

-- ---------------------------------------------------------------- undo and restore

-- Puts a record back to how it was after the given change, or with `undo`, before it.
-- Returns false if there's nothing to go back to, or if undoing would lose a newer change.
create function public.restore_version(change_id bigint, undo boolean default false)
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
revoke execute on function public.restore_version(bigint, boolean) from public, anon, authenticated, service_role;
grant execute on function public.restore_version(bigint, boolean) to authenticated;

-- ---------------------------------------------------------------- export

-- Every table in full, including ones added later.
create function public.export_tables()
returns table (name text, rows jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_staff() or current_setting('role', true) = 'service_role') then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  for name in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t) -> ''id''), ''[]'') from public.%I t', name) into rows;
    return next;
  end loop;
end;
$$;
revoke execute on function public.export_tables() from public, anon, authenticated, service_role;
grant execute on function public.export_tables() to authenticated, service_role;
