alter table public.settings
  add column if not exists homepage_content jsonb not null default '{}'::jsonb;

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text,
  body text not null,
  author text,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.blog_posts enable row level security;
grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'blog_posts' and policyname = 'admin_all'
  ) then
    execute 'create policy admin_all on public.blog_posts for all to authenticated using (public.is_admin()) with check (public.is_admin())';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'blog_posts' and policyname = 'read_published_blog_posts'
  ) then
    execute 'create policy read_published_blog_posts on public.blog_posts for select using (status = ''published'')';
  end if;
end $$;

notify pgrst, 'reload schema';
