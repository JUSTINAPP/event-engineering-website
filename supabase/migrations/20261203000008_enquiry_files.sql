-- Drawings uploaded with the enquiry form on /contact-us/.
--
-- Private bucket: no storage policies, so the publishable key can't list, read or
-- write it. The server gives the browser a one-time upload link per file
-- (lib/forms/actions.ts). Limits match lib/forms/files.ts.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'enquiry-files', 'enquiry-files', false, 20971520,
  array['application/pdf', 'image/vnd.dwg', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/tiff']
)
on conflict (id) do nothing;

alter table public.form_submissions add column files text[] not null default '{}';
comment on column public.form_submissions.files is 'Paths of uploaded drawings in the private enquiry-files bucket.';
