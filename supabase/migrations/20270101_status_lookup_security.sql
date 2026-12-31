create extension if not exists pgcrypto;

create or replace function public.generate_registration_code() returns text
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

alter table public.registrations
  alter column reg_code set default public.generate_registration_code();

create table if not exists public.status_lookup_limits (
  email text primary key,
  failed_attempts smallint not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.status_lookup_limits enable row level security;
revoke all on table public.status_lookup_limits from public, anon, authenticated;

create or replace function public.check_status(p_email text, p_code text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  normalized_email text := lower(trim(coalesce(p_email, '')));
  normalized_code text := upper(trim(coalesce(p_code, '')));
  checked_at timestamptz := clock_timestamp();
  attempt public.status_lookup_limits%rowtype;
  result jsonb;
begin
  if normalized_email = '' or normalized_code = '' then return null; end if;
  if not exists (select 1 from public.registrations where email = normalized_email) then return null; end if;

  insert into public.status_lookup_limits (email) values (normalized_email)
    on conflict (email) do nothing;
  select * into attempt from public.status_lookup_limits where email = normalized_email for update;

  if attempt.blocked_until is not null and attempt.blocked_until > checked_at then
    raise exception 'Too many incorrect attempts. Please wait for the temporary lockout to expire.';
  end if;
  if checked_at - attempt.window_started_at >= interval '15 minutes' then
    update public.status_lookup_limits set failed_attempts = 0, window_started_at = checked_at,
      blocked_until = null, updated_at = checked_at
    where email = normalized_email;
  end if;

  select jsonb_build_object('status', r.status, 'reason', r.reject_reason, 'course', c.title,
    'fee', h.fee, 'paystack_link', h.paystack_link, 'upload_id', r.id,
    'whatsapp_link', case when r.status = 'approved' then p.whatsapp_link end)
  into result
  from public.registrations r
  join public.cohorts h on h.id = r.cohort_id
  join public.courses c on c.id = h.course_id
  left join public.cohort_private p on p.cohort_id = h.id
  where r.email = normalized_email and r.reg_code = normalized_code;

  if result is null then
    update public.status_lookup_limits set
      failed_attempts = failed_attempts + 1,
      blocked_until = case when failed_attempts + 1 >= 10 then checked_at + interval '15 minutes' else null end,
      updated_at = checked_at
    where email = normalized_email;
    return null;
  end if;

  update public.status_lookup_limits set failed_attempts = 0, window_started_at = checked_at,
    blocked_until = null, updated_at = checked_at
  where email = normalized_email;
  return result;
end $$;

revoke execute on function public.check_status(text, text) from public;
grant execute on function public.check_status(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
