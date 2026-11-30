-- Move the RLS role helper out of the exposed `public` schema (advisor 0028/0029).
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to anon, authenticated;

create or replace function app_private.role_level() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case role when 'admin' then 3 when 'editor' then 2 when 'viewer' then 1 end
    from public.admin_roles where user_id = auth.uid()
  ), 0);
$$;
revoke all on function app_private.role_level() from public;
grant execute on function app_private.role_level() to anon, authenticated;

drop policy "entries: public reads published" on public.entries;
drop policy "entries: editor inserts drafts, admin any" on public.entries;
drop policy "entries: editor updates drafts, admin any" on public.entries;
drop policy "entries: admin deletes" on public.entries;
drop policy "roles: read own or admin" on public.admin_roles;
drop policy "roles: admin manages" on public.admin_roles;
drop policy "audit: admin reads" on public.audit_log;

create policy "entries: public reads published" on public.entries for select
  using (status = 'published' or (select app_private.role_level()) >= 1);
create policy "entries: editor inserts drafts, admin any" on public.entries for insert to authenticated
  with check ((select app_private.role_level()) >= 3 or ((select app_private.role_level()) = 2 and status = 'draft'));
create policy "entries: editor updates drafts, admin any" on public.entries for update to authenticated
  using ((select app_private.role_level()) >= 3 or ((select app_private.role_level()) = 2 and status = 'draft'))
  with check ((select app_private.role_level()) >= 3 or ((select app_private.role_level()) = 2 and status = 'draft'));
create policy "entries: admin deletes" on public.entries for delete to authenticated
  using ((select app_private.role_level()) >= 3);
create policy "roles: read own or admin" on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select app_private.role_level()) >= 3);
create policy "roles: admin manages" on public.admin_roles for all to authenticated
  using ((select app_private.role_level()) >= 3) with check ((select app_private.role_level()) >= 3);
create policy "audit: admin reads" on public.audit_log for select to authenticated
  using ((select app_private.role_level()) >= 3);

drop function public.app_role_level();
-- validate_entry is SECURITY INVOKER and only reads public schemas; restrict RPC to signed-in users.
revoke execute on function public.validate_entry(text, jsonb) from public, anon;
grant execute on function public.validate_entry(text, jsonb) to authenticated;
