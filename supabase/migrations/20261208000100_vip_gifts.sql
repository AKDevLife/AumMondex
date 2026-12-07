-- VIP gift: a promotion can also give existing VIPs extra days, claimed by the member (once per promotion,
-- while the promotion runs). Eligible: VIP still valid when the promotion started or when claiming.
alter table public.vip_promotions
  add column bonus_days integer not null default 0 check (bonus_days between 0 and 365);

create table public.vip_gift_claims (
  promotion_id bigint not null references public.vip_promotions (id) on delete cascade,
  email text not null,
  days integer not null,
  claimed_at timestamptz not null default now(),
  primary key (promotion_id, email)
);
alter table public.vip_gift_claims enable row level security;
revoke all on public.vip_gift_claims from anon, authenticated;
grant select on public.vip_gift_claims to authenticated;
create policy "vip_gift_claims: staff reads" on public.vip_gift_claims for select to authenticated
  using ((select app_private.role_level()) >= 1);

-- Gifts this signed-in member can claim now (current device only).
create or replace function public.my_vip_gifts() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', p.id, 'name', p.name, 'days', p.bonus_days, 'until', p.ends_at) order by p.ends_at), '[]'::json)
  from public.vip_promotions p
  join public.vip_members m on m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  where p.enabled and p.bonus_days > 0 and now() >= p.starts_at and now() < p.ends_at
    and m.current_session is not null and m.current_session::text = auth.jwt() ->> 'session_id'
    and (m.vip_until > now() or m.vip_until > p.starts_at)
    and not exists (select 1 from public.vip_gift_claims c where c.promotion_id = p.id and c.email = m.email);
$$;
revoke execute on function public.my_vip_gifts() from public, anon;
grant execute on function public.my_vip_gifts() to authenticated;

-- Claim one gift: extends vip_until from max(now, vip_until). Returns the new vip_until.
create or replace function public.claim_vip_gift(p_promotion_id bigint) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(coalesce(auth.jwt() ->> 'email', ''));
  p public.vip_promotions;
  m public.vip_members;
  until timestamptz;
begin
  select * into m from public.vip_members where email = e for update;
  if not found or m.current_session is null or m.current_session::text is distinct from auth.jwt() ->> 'session_id' then
    raise exception 'not a VIP on this device' using errcode = '42501';
  end if;
  select * into p from public.vip_promotions where id = p_promotion_id;
  if not found or not p.enabled or p.bonus_days <= 0 or now() < p.starts_at or now() >= p.ends_at then
    raise exception 'gift not available' using errcode = '22023';
  end if;
  if not (m.vip_until > now() or m.vip_until > p.starts_at) then
    raise exception 'not eligible' using errcode = '42501';
  end if;
  insert into public.vip_gift_claims (promotion_id, email, days) values (p.id, e, p.bonus_days)
    on conflict do nothing;
  if not found then raise exception 'already claimed' using errcode = '23505'; end if;
  until := greatest(now(), m.vip_until) + make_interval(days => p.bonus_days);
  update public.vip_members set vip_until = until, updated_at = now() where email = e;
  return until;
end $$;
revoke execute on function public.claim_vip_gift(bigint) from public, anon;
grant execute on function public.claim_vip_gift(bigint) to authenticated;
