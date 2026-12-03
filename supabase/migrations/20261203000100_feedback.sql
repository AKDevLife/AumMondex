-- Public feedback ("ส่งความคิดเห็น"): anyone can submit, only through public.submit_feedback, which is
-- rate-limited to 10 submissions per IP per Bangkok calendar day (and a global daily cap against floods).
-- The IP is never stored: only a peppered SHA-256 of (IP, day) in a table no API role can read.
-- Staff read feedback (viewer+), editors/admins change status/note, admins delete. Changes are audited.

create table public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  kind text not null check (kind in ('improve', 'new_tool', 'bug', 'other')),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  page text check (page is null or char_length(page) <= 200),
  contact text check (contact is null or char_length(contact) <= 120),
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'dismissed')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000)
);
create index feedback_created_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;

create policy "feedback: staff reads" on public.feedback for select to authenticated
  using ((select app_private.role_level()) >= 1);
create policy "feedback: editor updates" on public.feedback for update to authenticated
  using ((select app_private.role_level()) >= 2) with check ((select app_private.role_level()) >= 2);
create policy "feedback: admin deletes" on public.feedback for delete to authenticated
  using ((select app_private.role_level()) >= 3);

revoke all on public.feedback from anon, authenticated;
grant select, delete on public.feedback to authenticated;
grant update (status, admin_note) on public.feedback to authenticated; -- message/kind are immutable

create or replace function app_private.feedback_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;
revoke execute on function app_private.feedback_touch() from public, anon, authenticated;
create trigger feedback_touch before update on public.feedback
  for each row execute function app_private.feedback_touch();
create trigger feedback_audit after update or delete on public.feedback
  for each row execute function public.audit_write('id');

-- Rate-limit state (no IPs, no API access).
create table app_private.secrets (name text primary key, value text not null);
alter table app_private.secrets enable row level security;
revoke all on app_private.secrets from public, anon, authenticated;
insert into app_private.secrets (name, value) values ('feedback_pepper', encode(extensions.gen_random_bytes(32), 'hex'));

create table app_private.feedback_rate (
  ip_hash text not null,
  day date not null,
  count int not null default 0,
  primary key (ip_hash, day)
);
alter table app_private.feedback_rate enable row level security;
revoke all on app_private.feedback_rate from public, anon, authenticated;

create or replace function public.submit_feedback(p_kind text, p_message text, p_page text default null, p_contact text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  per_ip constant int := 10;
  global_cap constant int := 500;
  h json := coalesce(nullif(current_setting('request.headers', true), '')::json, '{}'::json);
  -- cf-connecting-ip is set by Supabase's edge and cannot be forged by the client; XFF is the fallback.
  ip text := coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(btrim(split_part(h->>'x-forwarded-for', ',', 1)), ''), 'unknown');
  d date := (now() at time zone 'Asia/Bangkok')::date;
  msg text := btrim(coalesce(p_message, ''));
  k text;
  n int;
begin
  if p_kind is null or p_kind not in ('improve', 'new_tool', 'bug', 'other') then
    raise exception 'invalid kind' using errcode = '22023';
  end if;
  if char_length(msg) < 5 or char_length(msg) > 2000 then
    raise exception 'message must be 5-2000 characters' using errcode = '22023';
  end if;

  select encode(extensions.digest(s.value || '|' || ip || '|' || d::text, 'sha256'), 'hex') into k
    from app_private.secrets s where s.name = 'feedback_pepper';
  delete from app_private.feedback_rate where day < d - 1;
  insert into app_private.feedback_rate as r (ip_hash, day, count) values (k, d, 1)
    on conflict (ip_hash, day) do update set count = r.count + 1
    returning r.count into n;
  -- PT429 → PostgREST answers HTTP 429. The exception rolls back the increment, so the count stays at the cap.
  if n > per_ip then
    raise exception 'rate_limited' using errcode = 'PT429', detail = 'per_ip';
  end if;
  if (select count(*) from public.feedback where created_at >= (d::timestamp at time zone 'Asia/Bangkok')) >= global_cap then
    raise exception 'rate_limited' using errcode = 'PT429', detail = 'global';
  end if;

  insert into public.feedback (kind, message, page, contact)
  values (p_kind, msg, nullif(left(btrim(coalesce(p_page, '')), 200), ''), nullif(left(btrim(coalesce(p_contact, '')), 120), ''));
  return json_build_object('ok', true, 'remaining', per_ip - n);
end;
$$;
revoke execute on function public.submit_feedback(text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text, text, text) to anon, authenticated;
