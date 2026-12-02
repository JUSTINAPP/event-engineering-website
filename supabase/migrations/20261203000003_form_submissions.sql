-- Contact and newsletter form submissions.
--
-- Private: RLS is on with no policies, so the publishable key can neither read
-- nor write. Submissions are inserted on the server (a Server Action using the
-- secret key) after validation and spam checks.

create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  form text not null check (form in ('contact', 'newsletter')),
  name text,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message text,
  -- Every field as submitted, keyed by field name, in case a form gains fields.
  fields jsonb not null default '{}'::jsonb,
  -- The page the form was sent from, e.g. /contact-us/
  page_path text,
  status text not null default 'new' check (status in ('new', 'handled', 'spam')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

create index form_submissions_created_at_idx on public.form_submissions (created_at desc);
create index form_submissions_status_idx on public.form_submissions (status) where status = 'new';

alter table public.form_submissions enable row level security;

revoke all on public.form_submissions from anon, authenticated;
grant all on public.form_submissions to service_role;
