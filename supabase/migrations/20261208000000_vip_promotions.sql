-- VIP promotions: staff can open chosen VIP perks to every visitor (no sign-in) for a date range.
-- Paid VIP is unchanged. Visitors read only the merged active promotion via vip_promotion().
create table public.vip_promotions (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  perks text[] not null default '{}' check (perks <@ array['colors','themes','sounds','skins','bills','score','favorites','icons']::text[]),
  hide_payment boolean not null default false,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
alter table public.vip_promotions enable row level security;
revoke all on public.vip_promotions from anon, authenticated;
grant select, insert, update, delete on public.vip_promotions to authenticated;
create policy "vip_promotions: staff reads" on public.vip_promotions for select to authenticated
  using ((select app_private.role_level()) >= 1);
create policy "vip_promotions: editor inserts" on public.vip_promotions for insert to authenticated
  with check ((select app_private.role_level()) >= 2);
create policy "vip_promotions: editor updates" on public.vip_promotions for update to authenticated
  using ((select app_private.role_level()) >= 2) with check ((select app_private.role_level()) >= 2);
create policy "vip_promotions: editor deletes" on public.vip_promotions for delete to authenticated
  using ((select app_private.role_level()) >= 2);
create trigger vip_promotions_audit after insert or update or delete on public.vip_promotions
  for each row execute function public.audit_write('id');

-- Merged active promotion for everyone: perks (union), the latest end, hide_payment if any says so; null if none.
create or replace function public.vip_promotion() returns json
language sql stable security definer set search_path = '' as $$
  select case when count(*) = 0 then null else json_build_object(
    'perks', coalesce((select array_agg(distinct p order by p) from public.vip_promotions q, unnest(q.perks) p
                       where q.enabled and now() >= q.starts_at and now() < q.ends_at), '{}'),
    'until', max(ends_at),
    'hidePayment', bool_or(hide_payment)) end
  from public.vip_promotions where enabled and now() >= starts_at and now() < ends_at;
$$;
revoke execute on function public.vip_promotion() from public;
grant execute on function public.vip_promotion() to anon, authenticated;

-- VIP pack (music/sounds, skins, bill templates, icons) is readable by anyone while a promotion opens one of them.
create or replace function app_private.promo_pack_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vip_promotions
    where enabled and now() >= starts_at and now() < ends_at and perks && array['sounds','skins','bills','icons']::text[]);
$$;
revoke execute on function app_private.promo_pack_open() from public;
grant execute on function app_private.promo_pack_open() to anon, authenticated;
create policy "vip-assets: open promotion reads" on storage.objects for select to anon, authenticated
  using (bucket_id = 'vip-assets' and app_private.promo_pack_open());

-- Current free trial (decision 2026-12-07): every perk, payment hidden, until 2027-01-07 (Bangkok).
insert into public.vip_promotions (name, starts_at, ends_at, perks, hide_payment)
values ('ทดลอง VIP ฟรี 1 เดือน', '2026-12-07T00:00:00+07', '2027-01-07T00:00:00+07',
        array['colors','themes','sounds','skins','bills','score','favorites','icons'], true);
