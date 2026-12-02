-- Public Storage bucket for the images copied from WordPress by scripts/migrate-images.ts.
-- Files keep their WordPress uploads path, e.g. media/2024/05/photo-1024x683.jpg.
-- Public buckets are readable by URL without a policy; only the secret key can upload.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
