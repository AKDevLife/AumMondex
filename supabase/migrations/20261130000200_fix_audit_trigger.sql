-- audit_write is shared by entries and admin_roles; avoid referencing table-specific columns directly.
create or replace function public.audit_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  act text := lower(tg_op);
begin
  if tg_table_name = 'entries' and tg_op = 'UPDATE' and (o->>'status') is distinct from (n->>'status') then
    act := case when n->>'status' = 'published' then 'publish' else 'unpublish' end;
  end if;
  insert into public.audit_log (actor, actor_email, action, target_table, target_id, before, after)
  values (auth.uid(), auth.jwt()->>'email', act, tg_table_name, coalesce(n->>(tg_argv[0]), o->>(tg_argv[0])), o, n);
  return coalesce(new, old);
end;
$$;
revoke execute on function public.audit_write() from public, anon, authenticated;
