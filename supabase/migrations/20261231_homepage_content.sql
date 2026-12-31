alter table public.settings
  add column if not exists homepage_content jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
