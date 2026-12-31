-- GeoNexis Academy: run once in the SQL Editor of a new Supabase project
begin;
create table admins (user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from admins where user_id = auth.uid()) $$;

create table categories (id serial primary key, name text unique not null, sort int default 0);
create table courses (
  id uuid primary key default gen_random_uuid(),
  category_id int not null references categories, slug text unique not null, title text not null,
  summary text, description text, curriculum jsonb default '[]', requirements text,
  level text default 'Beginner', image_url text, featured boolean default false,
  status text not null default 'coming_soon'
    check (status in ('open','coming_soon','ongoing','closed','completed')));
create table cohorts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses, name text not null, start_date date, duration text,
  fee numeric(12,2) not null check (fee >= 0), seat_limit int not null check (seat_limit > 0),
  paystack_link text check (paystack_link like 'https://%'), active boolean default true);
create table cohort_private (cohort_id uuid primary key references cohorts on delete cascade, whatsapp_link text);
create extension if not exists pgcrypto;
create function public.generate_registration_code() returns text
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare extension_schema text; token bytea;
begin
  select n.nspname into extension_schema
  from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgcrypto';
  if extension_schema is null then raise exception 'pgcrypto extension is required'; end if;
  execute format('select %I.gen_random_bytes(16)', extension_schema) into token;
  return 'GN-' || upper(encode(token, 'hex'));
end $$;
revoke all on function public.generate_registration_code() from public, anon, authenticated;

create table registrations (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references cohorts,
  reg_code text unique not null default public.generate_registration_code(),
  full_name text not null, email text not null, whatsapp text not null, education text, skill_level text,
  status text not null default 'pending' check (status in ('pending','submitted','approved','rejected')),
  receipt_path text, paystack_ref text unique, reject_reason text,
  created_at timestamptz default now(), approved_at timestamptz,
  unique (cohort_id, email));
create table status_lookup_limits (
  email text primary key,
  failed_attempts smallint not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now());
alter table status_lookup_limits enable row level security;
revoke all on table status_lookup_limits from public, anon, authenticated;
create table waitlist (id serial primary key, course_id uuid not null references courses,
  name text not null, email text not null, whatsapp text, created_at timestamptz default now());
create table messages (id serial primary key, name text not null, email text not null,
  body text not null check (length(body) <= 2000), created_at timestamptz default now());
create table settings (id int primary key default 1 check (id = 1), whatsapp_number text,
  phone text, email text, instagram text, linkedin text,
  homepage_content jsonb not null default '{}'::jsonb);
create table blog_posts (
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
insert into settings (id) values (1);

insert into categories (name, sort) values
 ('Programming and Geospatial Data Science',1), ('WebGIS Development',2), ('Mobile GIS Development',3),
 ('Geospatial Automation',4), ('GeoAI and Machine Learning',5), ('Advanced Geospatial Technologies',6);

-- Row Level Security
do $$ declare t text; begin
  foreach t in array array['admins','categories','courses','cohorts','cohort_private',
                           'registrations','waitlist','messages','settings','blog_posts'] loop
    execute format('alter table %I enable row level security', t);
    if t <> 'admins' then
      execute format('create policy admin_all on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
      execute format('grant select, insert, update, delete on %I to authenticated', t);
    end if;
  end loop;
end $$;

create policy read_categories on categories for select using (true);
create policy read_courses on courses for select using (true);
create policy read_cohorts on cohorts for select using (active);
create policy read_settings on settings for select using (true);
create policy read_published_blog_posts on blog_posts for select using (status = 'published');
create policy join_waitlist on waitlist for insert with check (true);
create policy send_message on messages for insert with check (true);
grant select on categories, courses, cohorts, settings, blog_posts to anon, authenticated;
grant insert on waitlist, messages to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;

-- Public actions
create function register(p_cohort uuid, p_name text, p_email text, p_whatsapp text, p_education text, p_level text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r registrations;
begin
  if trim(p_name) = '' or p_email not like '%_@_%.__%' or length(p_whatsapp) < 10 then
    raise exception 'Please check your details'; end if;
  if not exists (select 1 from cohorts h join courses c on c.id = h.course_id
      where h.id = p_cohort and h.active and c.status = 'open'
      and (select count(*) from registrations where cohort_id = h.id and status = 'approved') < h.seat_limit)
  then raise exception 'Registration is not open'; end if;
  insert into registrations (cohort_id, full_name, email, whatsapp, education, skill_level)
  values (p_cohort, trim(p_name), lower(trim(p_email)), p_whatsapp, p_education, p_level) returning * into r;
  return jsonb_build_object('code', r.reg_code);
exception when unique_violation then
  raise exception 'Already registered. Use your code or message us.';
end $$;

create function check_status(p_email text, p_code text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  normalized_email text := lower(trim(coalesce(p_email, '')));
  normalized_code text := upper(trim(coalesce(p_code, '')));
  checked_at timestamptz := clock_timestamp();
  attempt status_lookup_limits%rowtype;
  result jsonb;
begin
  if normalized_email = '' or normalized_code = '' then return null; end if;
  if not exists (select 1 from registrations where email = normalized_email) then return null; end if;

  insert into status_lookup_limits (email) values (normalized_email)
    on conflict (email) do nothing;
  select * into attempt from status_lookup_limits where email = normalized_email for update;

  if attempt.blocked_until is not null and attempt.blocked_until > checked_at then
    raise exception 'Too many incorrect attempts. Please wait for the temporary lockout to expire.';
  end if;
  if checked_at - attempt.window_started_at >= interval '15 minutes' then
    update status_lookup_limits set failed_attempts = 0, window_started_at = checked_at,
      blocked_until = null, updated_at = checked_at
    where email = normalized_email;
  end if;

  select jsonb_build_object('status', r.status, 'reason', r.reject_reason, 'course', c.title,
    'fee', h.fee, 'paystack_link', h.paystack_link, 'upload_id', r.id,
    'whatsapp_link', case when r.status = 'approved' then p.whatsapp_link end)
  into result
  from registrations r join cohorts h on h.id = r.cohort_id join courses c on c.id = h.course_id
  left join cohort_private p on p.cohort_id = h.id
  where r.email = normalized_email and r.reg_code = normalized_code;

  if result is null then
    update status_lookup_limits set
      failed_attempts = failed_attempts + 1,
      blocked_until = case when failed_attempts + 1 >= 10 then checked_at + interval '15 minutes' else null end,
      updated_at = checked_at
    where email = normalized_email;
    return null;
  end if;

  update status_lookup_limits set failed_attempts = 0, window_started_at = checked_at,
    blocked_until = null, updated_at = checked_at
  where email = normalized_email;
  return result;
end $$;

create function submit_receipt(p_email text, p_code text, p_path text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update registrations set receipt_path = p_path, status = 'submitted', reject_reason = null
  where email = lower(trim(p_email)) and reg_code = upper(trim(p_code))
    and status in ('pending','rejected') and p_path like id::text || '/%';
  return found;
end $$;

-- Admin actions
create function approve(p_id uuid, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare h cohorts;
begin
  if not is_admin() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_ref), '') = '' then raise exception 'Paystack reference required'; end if;
  select * into h from cohorts where id = (select cohort_id from registrations where id = p_id) for update;
  if (select count(*) from registrations where cohort_id = h.id and status = 'approved') >= h.seat_limit
  then raise exception 'Cohort is full'; end if;
  update registrations set status = 'approved', paystack_ref = trim(p_ref), approved_at = now()
  where id = p_id and status <> 'approved';
end $$;

create function reject(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Not allowed'; end if;
  update registrations set status = 'rejected', reject_reason = p_reason where id = p_id and status <> 'approved';
end $$;
revoke execute on function approve(uuid,text), reject(uuid,text) from public, anon;
grant execute on function approve(uuid,text), reject(uuid,text) to authenticated;

-- Private receipt storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts','receipts',false,5242880, array['image/jpeg','image/png','application/pdf']);
create function can_upload(p_folder text) returns boolean language sql security definer set search_path = public
as $$ select exists(select 1 from registrations where id::text = p_folder and status in ('pending','rejected')) $$;
create policy receipt_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'receipts' and public.can_upload((storage.foldername(name))[1]));
create policy receipt_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_admin());
revoke execute on function register(uuid,text,text,text,text,text), check_status(text,text), submit_receipt(text,text,text) from public;
grant execute on function register(uuid,text,text,text,text,text), check_status(text,text), submit_receipt(text,text,text) to anon, authenticated;


-- Starter courses (all 'coming_soon' until you open them in the admin)
insert into courses (category_id, slug, title, image_url, featured)
select c.id, v.slug, v.title, v.img, v.featured from (values
 ('Programming and Geospatial Data Science','python-for-geospatial-analysis-and-data-science','Python for Geospatial Analysis and Data Science','/assets/images/py.jpg',true),
 ('Programming and Geospatial Data Science','javascript-for-geospatial-development','JavaScript for Geospatial Development','/assets/images/py.jpg',false),
 ('Programming and Geospatial Data Science','sql-and-spatial-database-programming','SQL and Spatial Database Programming','/assets/images/py.jpg',false),
 ('Programming and Geospatial Data Science','geospatial-programming-and-software-development','Geospatial Programming and Software Development','/assets/images/py.jpg',false),
 ('WebGIS Development','webgis-development','WebGIS Development','/assets/images/web.jpg',true),
 ('WebGIS Development','interactive-web-mapping','Interactive Web Mapping','/assets/images/web.jpg',false),
 ('WebGIS Development','geospatial-dashboards-and-visualisation','Geospatial Dashboards and Visualisation','/assets/images/web.jpg',false),
 ('WebGIS Development','gis-api-and-backend-development','GIS API and Backend Development','/assets/images/web.jpg',false),
 ('Mobile GIS Development','mobile-gis-application-development','Mobile GIS Application Development','/assets/images/mob.jpg',false),
 ('Mobile GIS Development','location-based-application-development','Location-Based Application Development','/assets/images/mob.jpg',false),
 ('Mobile GIS Development','gps-and-real-time-mapping-applications','GPS and Real-Time Mapping Applications','/assets/images/mob.jpg',false),
 ('Mobile GIS Development','offline-mapping-and-field-data-collection-applications','Offline Mapping and Field Data Collection Applications','/assets/images/mob.jpg',false),
 ('Geospatial Automation','gis-workflow-automation','GIS Workflow Automation','/assets/images/auto.jpg',false),
 ('Geospatial Automation','geospatial-data-processing-automation','Geospatial Data Processing Automation','/assets/images/auto.jpg',false),
 ('Geospatial Automation','remote-sensing-automation','Remote Sensing Automation','/assets/images/auto.jpg',false),
 ('Geospatial Automation','gis-automation-with-python','GIS Automation with Python','/assets/images/auto.jpg',false),
 ('GeoAI and Machine Learning','geospatial-artificial-intelligence-geoai','Geospatial Artificial Intelligence (GeoAI)','/assets/images/ai.jpg',true),
 ('GeoAI and Machine Learning','machine-learning-for-geospatial-applications','Machine Learning for Geospatial Applications','/assets/images/ai.jpg',false),
 ('GeoAI and Machine Learning','deep-learning-for-remote-sensing','Deep Learning for Remote Sensing','/assets/images/ai.jpg',false),
 ('GeoAI and Machine Learning','computer-vision-and-object-detection','Computer Vision and Object Detection','/assets/images/ai.jpg',false),
 ('GeoAI and Machine Learning','ai-powered-geospatial-systems','AI-Powered Geospatial Systems','/assets/images/ai.jpg',false),
 ('Advanced Geospatial Technologies','3d-gis-and-digital-twin-development','3D GIS and Digital Twin Development','/assets/images/rs.jpg',false),
 ('Advanced Geospatial Technologies','remote-sensing-and-earth-observation-programming','Remote Sensing and Earth Observation Programming','/assets/images/rs.jpg',false),
 ('Advanced Geospatial Technologies','geospatial-data-engineering','Geospatial Data Engineering','/assets/images/rs.jpg',false),
 ('Advanced Geospatial Technologies','cloud-based-geospatial-applications','Cloud-Based Geospatial Applications','/assets/images/rs.jpg',false)
) as v(cat, slug, title, img, featured) join categories c on c.name = v.cat;
commit;
