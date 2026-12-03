-- Require MFA (aal2) for every role privilege. A password-only session (aal1) behaves like anon:
-- reads published entries only; cannot see drafts, write, read audit or manage roles.
-- Users can still read their own admin_roles row (policy uses auth.uid()), so the UI can show the MFA step.
create or replace function app_private.role_level() returns int
language sql stable security definer set search_path = '' as $$
  select case when coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' then coalesce((
    select case role when 'admin' then 3 when 'editor' then 2 when 'viewer' then 1 end
    from public.admin_roles where user_id = auth.uid()
  ), 0) else 0 end;
$$;
