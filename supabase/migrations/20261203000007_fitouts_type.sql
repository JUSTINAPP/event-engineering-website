-- Allow "fitouts" as a job type. Every type allowed before still is.
alter table public.projects
  drop constraint projects_types_check,
  add constraint projects_types_check check (
    types <@ array[
      'public-art',
      'film-tv',
      'events',
      'high-risk-works-and-specialist-rigging-design',
      'project-management',
      'reporting',
      'fitouts'
    ]::text[]
  );
