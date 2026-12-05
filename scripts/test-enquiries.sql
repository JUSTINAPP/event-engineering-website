-- 20 made-up enquiries for trying out /admin/enquiries/ on the local database:
--
--   npm run enquiries:test
--
-- It runs inside the local Docker database and uses no keys, so it can't reach the
-- live one. Run it again for fresh dates: it replaces the test enquiries.
-- Everything is marked TEST and uses example.com, which can't receive email.
begin;

-- Draft jobs made from the last lot
update public.projects set deleted_at = now()
  where deleted_at is null and not show_on_website and title like '%TEST%' and slug <> 'test-acme-launch';

-- Off so the history can be given realistic dates. Back on below.
alter table public.form_submissions disable trigger user;
alter table public.enquiry_notes disable trigger user;
alter table public.enquiry_files disable trigger user;
alter table public.audit_log disable trigger user;

delete from public.audit_log where table_name = 'enquiry_notes'
  and coalesce(after, before) ->> 'enquiry_id' in (select id::text from public.form_submissions where name like '%TEST%' and email like '%@example.com');
delete from public.audit_log where table_name = 'enquiry_files'
  and coalesce(after, before) ->> 'enquiry_id' in (select id::text from public.form_submissions where name like '%TEST%' and email like '%@example.com');
delete from public.audit_log where table_name = 'form_submissions'
  and row_id in (select id::text from public.form_submissions where name like '%TEST%' and email like '%@example.com');
delete from public.form_submissions where name like '%TEST%' and email like '%@example.com';

-- A client to match: one draft job for TEST Acme Events
insert into public.projects (slug, path, title, client, show_on_website)
  select 'test-acme-launch', '/project/test-acme-launch/', 'TEST Acme launch', 'TEST Acme Events', false
  where not exists (select 1 from public.projects where slug = 'test-acme-launch');

insert into public.reply_templates (name, body)
  select * from (values
    ('TEST First reply', E'Hi {name},\n\nThanks for getting in touch about your {type} project. We''d love to help.\n\nHere are some similar jobs we''ve done:\n{jobs}\n\nDo you have any drawings or a site plan you could send?\n\nThanks,\n{me}\nEvent Engineering'),
    ('TEST Quote follow-up', E'Hi {name},\n\nJust checking you got our quote, and whether you have any questions.\n\nThanks,\n{me}\nEvent Engineering'),
    ('TEST Not for us', E'Hi {name},\n\nThanks for thinking of us. This one isn''t something we do, but good luck with it.\n\nThanks,\n{me}\nEvent Engineering')
  ) t (name, body)
  where not exists (select 1 from public.reply_templates r where r.name = t.name and r.deleted_at is null);
insert into public.saved_filters (name, query)
  select 'TEST Events soon', 'event=30&sort=event'
  where not exists (select 1 from public.saved_filters where name = 'TEST Events soon' and deleted_at is null);

do $$
declare
  people uuid[] := array(select user_id from public.staff order by created_at limit 2);
  names text[] := array(select coalesce(s.name, split_part(u.email, '@', 1)) from public.staff s join auth.users u on u.id = s.user_id order by s.created_at limit 2);
  today date := (now() at time zone 'Australia/Sydney')::date;
  t record;
  sub public.form_submissions;
  was jsonb;
  step text;
  moved timestamptz;
  who int;
  note_id bigint;
begin
  for t in
    select * from (values
      -- name, email, phone, company, type, location, message, days ago, hours to reply, statuses, person, follow up in (days), lost reason, note
      ('Alex Arbor TEST',    'alex@example.com',    '0400 000 001', 'TEST Acme Events',   'events',             'Carriageworks, Eveleigh NSW', 'A hanging sculpture over the bar for a two-night launch.',  0, 0,  '{}',                       0, null, null, null),
      ('Bo Banner TEST',     'bo@example.com',      '0400 000 002', null,                 'public-art',         'Hobart TAS',                  'We have a 6 m steel artwork and need certification.',       1, 0,  '{}',                       0, null, null, null),
      ('Cam Cable TEST',     'cam@example.com',     null,           'TEST Cable Films',   'film-tv',            'Melbourne VIC',               'Rigging a car for a stunt. Can you help in January?',       2, 0,  '{}',                       0, null, null, null),
      ('Dana Deck TEST',     'dana@example.com',    '0400 000 004', null,                 'other',              'Sydney',                      'Not sure what we need yet. Could we have a chat?',          4, 0,  '{}',                       1, 0,    null, null),
      ('Alex Arbor TEST',    'alex@example.com',    '0400 000 001', 'TEST Acme Events',   'fitouts',            'Surry Hills NSW',             'Also looking at a permanent ceiling piece for our office.', 6, 5,  '{contacted}',              1, -2,   null, 'Rang Alex. They will send drawings.'),
      ('Eli Easel TEST',     'eli@example.com',     '0400 000 005', 'TEST Easel Gallery', 'public-art',         'Newcastle NSW',               'Freestanding timber piece in a courtyard.',                 8, 20, '{contacted}',              1, 0,    null, 'Waiting on the artist.'),
      ('Fran Frame TEST',    'fran@example.com',    '0400 000 006', null,                 'events',             'Bondi NSW',                   'Temporary arch on the beach for a weekend.',                9, 3,  '{contacted}',              2, 3,    null, null),
      ('Gus Girder TEST',    'gus@example.com',     '+61 400 000 007', 'TEST Girder Co',  'project-management', 'Brisbane QLD',                'Need someone to run the install of three sculptures.',      12, 48, '{contacted}',             2, -1,   null, null),
      ('Hana Hoist TEST',    'hana@example.com',    '0400 000 008', 'TEST Hoist Theatre', 'high-risk-works-and-specialist-rigging-design', 'Adelaide SA', 'Flying system for a touring show.',                 14, 2,  '{contacted,quoted}',      1, 1,    null, 'Quoted. They decide after their board meets.'),
      ('Ira Inflate TEST',   'ira@example.com',     null,           null,                 'events',             'Parramatta NSW',              'Large inflatable in a park. Wind rating needed.',           16, 7,  '{contacted,quoted}',      2, -3,   null, null),
      ('Gail Girder TEST',   'gail@example.com',    '0400 000 007', 'TEST Girder Co',     'reporting',          'Brisbane QLD',                'Inspection report for an existing frame.',                  18, 26, '{contacted,quoted}',      1, 7,    null, null),
      ('Jo Joist TEST',      'jo@example.com',      '0400 000 010', 'TEST Joist Design',  'fitouts',            'Perth WA',                    'Suspended shelving in a shop.',                             22, 4,  '{contacted,quoted}',      0, null, null, null),
      ('Kit Keystone TEST',  'kit@example.com',     '0400 000 011', 'TEST Keystone Arts', 'public-art',         'Canberra ACT',                'Public artwork for a library atrium.',                      8, 6,  '{contacted,quoted,won}',  1, null, null, 'Signed the quote.'),
      ('Lee Lintel TEST',    'lee@example.com',     '0400 000 012', null,                 'events',             'Sydney Opera House, Sydney NSW', 'Stage set with a moving bridge.',                        33, 1,  '{contacted,quoted,won}',  2, null, null, null),
      ('Mo Mast TEST',       'mo@example.com',      '0400 000 013', 'TEST Mast Pictures', 'film-tv',            'Gold Coast QLD',              'Camera tower for a six-week shoot.',                        38, 12, '{contacted,quoted,won}',  1, null, null, null),
      ('Nic Nut TEST',       'nic@example.com',     null,           null,                 'events',             'Wollongong NSW',              'Small festival, needs a tower signed off.',                 41, 30, '{contacted,quoted,lost}', 2, null, 'Price', null),
      ('Ola Outrigger TEST', 'ola@example.com',     '0400 000 015', 'TEST Outrigger',     'reporting',          'Darwin NT',                   'Report on a shade structure by Friday.',                    45, 50, '{contacted,lost}',        1, null, 'Timing', null),
      ('Pip Pulley TEST',    'pip@example.com',     '0400 000 016', null,                 'other',              'Launceston TAS',              'Could you fix my garage door?',                             49, 0,  '{lost}',                  2, null, 'Not our kind of work', null),
      ('Quin Quoin TEST',    'quin@example.com',    '0400 000 017', 'TEST Quoin Studio',  'public-art',         'Geelong VIC',                 'Bronze figures along a river path.',                        55, 9,  '{contacted,quoted,won}',  1, null, null, null),
      ('Ray Rafter TEST',    'ray@example.com',     '0400 000 018', 'TEST Rafter Events', 'events',             'Byron Bay NSW',               'Main stage roof for a three-day festival.',                 60, 15, '{contacted,quoted,lost}', 1, null, 'Went with someone else', 'They used their usual engineer.')
    ) as v (name, email, phone, company, type, place, message, days, hours, path, person, follow, reason, note)
  loop
    insert into public.form_submissions (form, name, email, message, page_path, created_at, fields)
    values ('contact', t.name, t.email, t.message, '/contact-us/', now() - make_interval(days => t.days, hours => 1),
      jsonb_strip_nulls(jsonb_build_object('name', t.name, 'email', t.email, 'message', t.message, 'phone', t.phone, 'company', t.company,
        'project_type', t.type, 'location', t.place, 'start_date', (today + 6 + t.days * 3 % 70)::text, 'end_date', (today + 8 + t.days * 3 % 70)::text)))
    returning * into sub;
    insert into public.audit_log (at, table_name, row_id, action, after) values (sub.created_at, 'form_submissions', sub.id, 'add', to_jsonb(sub));

    who := least(greatest(t.person, 1), cardinality(people));
    moved := sub.created_at + make_interval(hours => t.hours);
    foreach step in array t.path::text[] loop
      was := to_jsonb(sub);
      update public.form_submissions set stage = step, lost_reason = case when step = 'lost' then t.reason end,
        -- One is left blank, as if they're still working it out
        quote_value = case when step = 'quoted' and t.name <> 'Jo Joist TEST' then 2500 + t.days * 350 else quote_value end where id = sub.id returning * into sub;
      insert into public.audit_log (at, table_name, row_id, action, user_id, user_name, before, after)
        values (moved, 'form_submissions', sub.id, 'change', people[who], names[who], was, to_jsonb(sub));
      moved := least(moved + interval '2 days 3 hours', now() - interval '5 minutes');
    end loop;

    if t.person > 0 or t.follow is not null then
      was := to_jsonb(sub);
      update public.form_submissions set assigned_to = case when t.person > 0 then people[who] end, follow_up_on = today + t.follow where id = sub.id returning * into sub;
      insert into public.audit_log (at, table_name, row_id, action, user_id, user_name, before, after)
        values (moved, 'form_submissions', sub.id, 'change', people[who], names[who], was, to_jsonb(sub));
    end if;

    if t.note is not null then
      insert into public.enquiry_notes (enquiry_id, body, created_at) values (sub.id, t.note, moved) returning id into note_id;
      insert into public.audit_log (at, table_name, row_id, action, user_id, user_name, after)
        select moved, 'enquiry_notes', note_id, 'add', people[who], names[who], to_jsonb(n) from public.enquiry_notes n where n.id = note_id;
    end if;
  end loop;

  insert into public.form_submissions (form, name, email, fields) values ('newsletter', 'TEST newsletter', 'newsletter@example.com', '{"email": "newsletter@example.com"}')
    returning * into sub;
  insert into public.audit_log (table_name, row_id, action, after) values ('form_submissions', sub.id, 'add', to_jsonb(sub));
end;
$$;

alter table public.form_submissions enable trigger user;
alter table public.enquiry_notes enable trigger user;
alter table public.enquiry_files enable trigger user;
alter table public.audit_log enable trigger user;

select stage, count(*) from public.form_submissions where form = 'contact' group by stage order by 1;
commit;
