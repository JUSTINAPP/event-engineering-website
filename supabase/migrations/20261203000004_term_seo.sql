-- SEO fields (Yoast title, description, sharing image; same shape as pages.seo)
-- for the project category and tag archive pages.

alter table public.categories add column seo jsonb not null default '{}'::jsonb;
alter table public.tags add column seo jsonb not null default '{}'::jsonb;
