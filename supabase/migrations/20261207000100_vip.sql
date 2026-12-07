-- VIP (monthly, manual PromptPay): a visitor uploads a transfer slip + email; staff (admin) checks the bank
-- app and approves → the email gets VIP for 1 month (extends from the current expiry if still active).
-- Nothing is stored for non-VIP visitors. Members prove the email with Supabase Auth email OTP and read
-- only their own row. Slips live in a private bucket readable by staff only.

-- Members: one row per email; VIP is active while vip_until > now() (no job needed to expire it).
create table public.vip_members (
  email text primary key check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  vip_until timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.vip_members enable row level security;
revoke all on public.vip_members from anon, authenticated;
grant select on public.vip_members to authenticated;
create policy "vip_members: own row or staff" on public.vip_members for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')) or (select app_private.role_level()) >= 1);

-- Requests: created only through submit_vip_request (rate-limited); staff read; admin decides via RPC.
create table public.vip_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  slip_path text not null unique check (slip_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  amount integer not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  reviewed_by uuid,
  reviewed_at timestamptz
);
create index vip_requests_status_idx on public.vip_requests (status, created_at desc);
alter table public.vip_requests enable row level security;
revoke all on public.vip_requests from anon, authenticated;
grant select on public.vip_requests to authenticated;
create policy "vip_requests: staff reads" on public.vip_requests for select to authenticated
  using ((select app_private.role_level()) >= 1);

create trigger vip_members_audit after insert or update or delete on public.vip_members
  for each row execute function public.audit_write('email');
create trigger vip_requests_audit after update on public.vip_requests
  for each row execute function public.audit_write('id');

-- Price lives in one place (THB / month).
insert into app_private.secrets (name, value) values ('vip_price_thb', '39') on conflict (name) do nothing;

-- Step 1 (anon): register a request, get the storage path to upload the slip to (within 15 minutes).
create or replace function public.submit_vip_request(p_email text, p_ext text)
returns json language plpgsql security definer set search_path = '' as $$
declare
  per_ip constant int := 5;
  global_cap constant int := 300;
  h json := coalesce(nullif(current_setting('request.headers', true), '')::json, '{}'::json);
  ip text := coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(btrim(split_part(h->>'x-forwarded-for', ',', 1)), ''), 'unknown');
  d date := (now() at time zone 'Asia/Bangkok')::date;
  e text := lower(btrim(coalesce(p_email, '')));
  ext text := lower(coalesce(p_ext, ''));
  path text;
  k text;
  n int;
begin
  if char_length(e) > 254 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if ext = 'jpeg' then ext := 'jpg'; end if;
  if ext not in ('jpg', 'png', 'webp') then
    raise exception 'invalid file type' using errcode = '22023';
  end if;
  select encode(extensions.digest(s.value || '|vip|' || ip || '|' || d::text, 'sha256'), 'hex') into k
    from app_private.secrets s where s.name = 'feedback_pepper';
  delete from app_private.feedback_rate where day < d - 1;
  insert into app_private.feedback_rate as r (ip_hash, day, count) values (k, d, 1)
    on conflict (ip_hash, day) do update set count = r.count + 1
    returning r.count into n;
  if n > per_ip then
    raise exception 'rate_limited' using errcode = 'PT429', detail = 'per_ip';
  end if;
  if (select count(*) from public.vip_requests where created_at >= (d::timestamp at time zone 'Asia/Bangkok')) >= global_cap then
    raise exception 'rate_limited' using errcode = 'PT429', detail = 'global';
  end if;
  path := gen_random_uuid()::text || '.' || ext;
  insert into public.vip_requests (email, slip_path, amount)
  values (e, path, (select value::int from app_private.secrets where name = 'vip_price_thb'));
  return json_build_object('ok', true, 'path', path, 'remaining', per_ip - n);
end;
$$;
revoke execute on function public.submit_vip_request(text, text) from public;
grant execute on function public.submit_vip_request(text, text) to anon, authenticated;

-- Price for the /vip page (public).
create or replace function public.vip_price() returns integer language sql stable security definer set search_path = '' as $$
  select value::int from app_private.secrets where name = 'vip_price_thb';
$$;
revoke execute on function public.vip_price() from public;
grant execute on function public.vip_price() to anon, authenticated;

-- Step 2 (anon): upload the slip. Allowed only for a fresh request's exact path (one file per request).
create or replace function app_private.vip_upload_allowed(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vip_requests r
                 where r.slip_path = p_name and r.status = 'pending' and r.created_at > now() - interval '15 minutes');
$$;
revoke execute on function app_private.vip_upload_allowed(text) from public;
grant execute on function app_private.vip_upload_allowed(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vip-slips', 'vip-slips', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "vip-slips: upload for own fresh request" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'vip-slips' and app_private.vip_upload_allowed(name));
create policy "vip-slips: staff reads" on storage.objects for select to authenticated
  using (bucket_id = 'vip-slips' and (select app_private.role_level()) >= 1);
create policy "vip-slips: admin deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'vip-slips' and (select app_private.role_level()) >= 3);

-- Step 3 (admin, MFA): approve → +1 month from max(now, current expiry); or reject with a note.
create or replace function public.review_vip_request(p_id bigint, p_approve boolean, p_note text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  r public.vip_requests;
  until timestamptz;
begin
  if (select app_private.role_level()) < 3 then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select * into r from public.vip_requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if r.status <> 'pending' then raise exception 'already reviewed' using errcode = '22023'; end if;
  update public.vip_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_note = nullif(left(btrim(coalesce(p_note, '')), 500), ''),
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
  if p_approve then
    insert into public.vip_members as m (email, vip_until) values (r.email, now() + interval '1 month')
      on conflict (email) do update
      set vip_until = greatest(now(), m.vip_until) + interval '1 month', updated_at = now()
      returning m.vip_until into until;
  end if;
  return json_build_object('ok', true, 'email', r.email, 'vip_until', until);
end;
$$;
revoke execute on function public.review_vip_request(bigint, boolean, text) from public, anon;
grant execute on function public.review_vip_request(bigint, boolean, text) to authenticated;

-- Housekeeping (daily, with feedback retention): drop requests whose slip never arrived (> 1 day).
-- Slip files of reviewed requests are deleted by the Admin app through the Storage API (30 days).
create or replace function app_private.purge_stale_vip_requests() returns integer
language plpgsql set search_path = '' as $$
declare n integer;
begin
  delete from public.vip_requests r
   where r.status = 'pending' and r.created_at < now() - interval '1 day'
     and not exists (select 1 from storage.objects o where o.bucket_id = 'vip-slips' and o.name = r.slip_path);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function app_private.purge_stale_vip_requests() from public, anon, authenticated;
select cron.schedule('vip-stale-requests', '33 20 * * *', 'select app_private.purge_stale_vip_requests()');
