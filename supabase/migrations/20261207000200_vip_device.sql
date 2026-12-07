-- VIP: one device at a time ("latest sign-in wins"). The auth session that last claimed the email is the
-- only one treated as VIP; other sessions see current=false and sign out. VIP-only files live in a private
-- bucket readable only by that current session, so they cannot be unlocked by editing client code.

alter table public.vip_members
  add column current_session uuid,
  add column device_claimed_at timestamptz;

-- True when the caller's session is the current device of an active VIP email.
create or replace function app_private.is_vip_current() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vip_members m
    where m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and m.vip_until > now()
      and m.current_session is not null
      and m.current_session::text = auth.jwt() ->> 'session_id');
$$;
revoke execute on function app_private.is_vip_current() from public, anon;
grant execute on function app_private.is_vip_current() to authenticated;

-- Status of the signed-in email for this session.
create or replace function public.my_vip() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'email', lower(auth.jwt() ->> 'email'),
    'vip_until', m.vip_until,
    'current', m.current_session is not null and m.current_session::text = auth.jwt() ->> 'session_id',
    'claimed', m.current_session is not null)
  from (select 1) one
  left join public.vip_members m on m.email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
revoke execute on function public.my_vip() from public, anon;
grant execute on function public.my_vip() to authenticated;

-- Make this session the email's device (call once right after signing in on a device).
create or replace function public.claim_vip_device() returns json
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(coalesce(auth.jwt() ->> 'email', ''));
  sid text := auth.jwt() ->> 'session_id';
begin
  if e = '' or sid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.vip_members set current_session = sid::uuid, device_claimed_at = now(), updated_at = now()
   where email = e and current_session is distinct from sid::uuid;
  return public.my_vip();
end;
$$;
revoke execute on function public.claim_vip_device() from public, anon;
grant execute on function public.claim_vip_device() to authenticated;

-- The old device learns it was replaced within seconds (Realtime respects the own-row RLS policy).
alter publication supabase_realtime add table public.vip_members;

-- VIP-only files (music, sound packs, skins, templates, icons): readable only by the current VIP session.
insert into storage.buckets (id, name, public, file_size_limit)
values ('vip-assets', 'vip-assets', false, 10485760)
on conflict (id) do nothing;
create policy "vip-assets: current VIP device reads" on storage.objects for select to authenticated
  using (bucket_id = 'vip-assets' and app_private.is_vip_current());
create policy "vip-assets: staff reads" on storage.objects for select to authenticated
  using (bucket_id = 'vip-assets' and (select app_private.role_level()) >= 1);
create policy "vip-assets: admin uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'vip-assets' and (select app_private.role_level()) >= 3);
create policy "vip-assets: admin deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'vip-assets' and (select app_private.role_level()) >= 3);
