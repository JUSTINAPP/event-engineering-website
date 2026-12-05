-- Job details (client, location, year, types) and the "show on website" switch.
--
-- Only adds to what's there. Existing project rows keep all their data.
-- Filled in by scripts/job-details.ts; blank means not known yet.
--
-- Anyone can read these columns for jobs shown on the website, so private
-- things (drawings, certificates, reports) belong in their own private table.

alter table public.projects
  add column client text,
  add column location text,
  add column year integer check (year between 1990 and 2100),
  -- Slugs of the service pages (SERVICE_SLUGS in lib/content/config.ts)
  add column types text[] not null default '{}' check (
    types <@ array[
      'public-art',
      'film-tv',
      'events',
      'high-risk-works-and-specialist-rigging-design',
      'project-management',
      'reporting'
    ]::text[]
  ),
  -- Off for new jobs until someone turns it on.
  add column show_on_website boolean not null default false;

comment on column public.projects.show_on_website is
  'The public can only see a job when this and published are both on.';

-- Everything on the website today stays on it.
update public.projects set show_on_website = true where published;

-- Restrictive policies apply on top of the existing ones, so the public needs
-- published (existing policy) and show_on_website (this one).
create policy "Only jobs switched on are public" on public.projects
  as restrictive for select to anon, authenticated using (show_on_website);

-- Category and tag links of hidden jobs are hidden too, so they aren't counted
-- in the portfolio filters. The subquery only sees projects the reader can see.
create policy "Only links of visible projects are public" on public.project_categories
  as restrictive for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
create policy "Only links of visible projects are public" on public.project_tags
  as restrictive for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
