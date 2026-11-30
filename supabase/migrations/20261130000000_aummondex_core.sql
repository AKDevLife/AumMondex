-- AumMondex Phase 4 core schema: entries, roles (RBAC), audit log, category schemas, server-side validation.
-- All authorization is enforced here (RLS + triggers). The UI only mirrors it for UX.

create extension if not exists pgcrypto;

-- ───────────── Category schemas (synced from the TS CategoryRegistry — single source of truth) ─────────────
create table public.category_schemas (
  id text primary key,
  kind text not null default 'catalog' check (kind in ('catalog', 'tool')),
  fields jsonb not null default '[]'::jsonb,
  synced_at timestamptz not null default now()
);

-- ───────────── Roles ─────────────
create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('viewer', 'editor', 'admin')),
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users (id) on delete set null
);

-- 0 = none, 1 = viewer, 2 = editor, 3 = admin
create or replace function public.app_role_level() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case role when 'admin' then 3 when 'editor' then 2 when 'viewer' then 1 end
    from public.admin_roles where user_id = auth.uid()
  ), 0);
$$;

-- ───────────── Entries ─────────────
create table public.entries (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_-]{0,127}$'),
  category_id text not null references public.category_schemas (id),
  status text not null default 'draft' check (status in ('draft', 'published')),
  fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);
create index entries_category_status_idx on public.entries (category_id, status);

-- ───────────── Audit log (append-only) ─────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  action text not null,
  target_table text not null,
  target_id text not null,
  before jsonb,
  after jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_target_idx on public.audit_log (target_table, target_id);

-- ───────────── Validation (mirrors src/registry/validation.ts; parity-tested) ─────────────
create or replace function public.validate_entry(p_category_id text, p_fields jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  cat public.category_schemas;
  issues jsonb := '[]'::jsonb;
  def jsonb; k text; v jsonb; t text; msg text; s text; n numeric; bad text[]; opts jsonb;
begin
  select * into cat from public.category_schemas where id = p_category_id;
  if not found then
    return jsonb_build_array(jsonb_build_object('field', 'categoryId', 'message', format('unknown category "%s"', p_category_id)));
  end if;
  if cat.kind = 'tool' then
    return jsonb_build_array(jsonb_build_object('field', 'categoryId', 'message', 'tool category has no entries'));
  end if;
  if p_fields is null or jsonb_typeof(p_fields) <> 'object' then
    return jsonb_build_array(jsonb_build_object('field', 'fields', 'message', 'must be an object'));
  end if;

  for k in select jsonb_object_keys(p_fields) loop
    if not exists (select 1 from jsonb_array_elements(cat.fields) f where f->>'key' = k) then
      issues := issues || jsonb_build_object('field', k, 'message', 'is not defined in category schema');
    end if;
  end loop;

  for def in select * from jsonb_array_elements(cat.fields) loop
    k := def->>'key'; v := p_fields->k; t := def->>'type'; msg := null; opts := def->'options';
    if v is null or jsonb_typeof(v) = 'null' or v = '""'::jsonb or v = '[]'::jsonb then
      if coalesce((def->>'required')::boolean, false) then msg := 'is required'; end if;
    elsif t in ('string', 'text', 'url', 'date') then
      if jsonb_typeof(v) <> 'string' then msg := 'must be a string';
      else
        s := v #>> '{}';
        if def ? 'min' and char_length(s) < (def->>'min')::numeric then msg := format('must be at least %s chars', def->>'min');
        elsif def ? 'max' and char_length(s) > (def->>'max')::numeric then msg := format('must be at most %s chars', def->>'max');
        elsif def ? 'pattern' and s !~ (def->>'pattern') then msg := 'has invalid format';
        elsif t = 'url' and s !~* '^https?://[^\s/?#]+[^\s]*$' then
          msg := case when s ~* '^[a-z][a-z0-9+.-]*:' then 'must be http(s) URL' else 'must be a valid URL' end;
        elsif t = 'date' then
          if s !~ '^\d{4}-\d{2}-\d{2}' then msg := 'must be an ISO date';
          else begin perform s::timestamptz; exception when others then msg := 'must be an ISO date'; end;
          end if;
        end if;
      end if;
    elsif t = 'number' then
      if jsonb_typeof(v) <> 'number' then msg := 'must be a number';
      else
        n := (v #>> '{}')::numeric;
        if def ? 'min' and n < (def->>'min')::numeric then msg := format('must be >= %s', def->>'min');
        elsif def ? 'max' and n > (def->>'max')::numeric then msg := format('must be <= %s', def->>'max');
        end if;
      end if;
    elsif t = 'boolean' then
      if jsonb_typeof(v) <> 'boolean' then msg := 'must be a boolean'; end if;
    elsif t = 'enum' then
      if jsonb_typeof(v) <> 'string' then msg := 'must be a string';
      elsif not coalesce(opts, '[]'::jsonb) ? (v #>> '{}') then
        msg := format('must be one of: %s', (select string_agg(o, ', ') from jsonb_array_elements_text(opts) o));
      end if;
    elsif t = 'tags' then
      if jsonb_typeof(v) <> 'array' or exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string') then
        msg := 'must be a string array';
      else
        if opts is not null then
          select array_agg(e) into bad from jsonb_array_elements_text(v) e where not opts ? e;
          if bad is not null then msg := format('invalid tags: %s', array_to_string(bad, ', ')); end if;
        end if;
        if msg is null and (select count(*) from jsonb_array_elements_text(v)) <> (select count(distinct e) from jsonb_array_elements_text(v) e) then
          msg := 'contains duplicate tags';
        end if;
      end if;
    end if;
    if msg is not null then issues := issues || jsonb_build_object('field', k, 'message', msg); end if;
  end loop;
  return issues;
end;
$$;

-- ───────────── Triggers ─────────────
create or replace function public.entries_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare issues jsonb;
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id then raise exception 'id is immutable' using errcode = '23514'; end if;
    if new.category_id <> old.category_id then raise exception 'category_id is immutable' using errcode = '23514'; end if;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  else
    new.created_at := now();
    new.created_by := auth.uid();
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  issues := public.validate_entry(new.category_id, new.fields);
  if jsonb_array_length(issues) > 0 then
    raise exception 'validation' using errcode = '23514', detail = issues::text;
  end if;
  return new;
end;
$$;
create trigger entries_before_write before insert or update on public.entries
  for each row execute function public.entries_before_write();

create or replace function public.audit_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rid text;
  act text;
begin
  rid := coalesce(to_jsonb(new)->>(tg_argv[0]), to_jsonb(old)->>(tg_argv[0]));
  act := case
    when tg_table_name = 'entries' and tg_op = 'UPDATE' and old.status is distinct from new.status then
      case when to_jsonb(new)->>'status' = 'published' then 'publish' else 'unpublish' end
    else lower(tg_op) end;
  insert into public.audit_log (actor, actor_email, action, target_table, target_id, before, after)
  values (auth.uid(), auth.jwt()->>'email', act, tg_table_name, rid,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end;
$$;
create trigger entries_audit after insert or update or delete on public.entries
  for each row execute function public.audit_write('id');
create trigger admin_roles_audit after insert or update or delete on public.admin_roles
  for each row execute function public.audit_write('user_id');

-- Never leave the system without an admin.
create or replace function public.admin_roles_keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'DELETE' and old.role = 'admin') or (tg_op = 'UPDATE' and old.role = 'admin' and new.role <> 'admin') then
    if not exists (select 1 from public.admin_roles where role = 'admin' and user_id <> old.user_id) then
      raise exception 'cannot remove the last admin' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'INSERT' then new.granted_by := coalesce(new.granted_by, auth.uid()); end if;
  return coalesce(new, old);
end;
$$;
create trigger admin_roles_keep_one_admin before update or delete or insert on public.admin_roles
  for each row execute function public.admin_roles_keep_one_admin();

-- ───────────── RLS ─────────────
alter table public.category_schemas enable row level security;
alter table public.admin_roles enable row level security;
alter table public.entries enable row level security;
alter table public.audit_log enable row level security;

create policy "schemas readable" on public.category_schemas for select using (true);

create policy "entries: public reads published" on public.entries for select
  using (status = 'published' or (select public.app_role_level()) >= 1);
create policy "entries: editor inserts drafts, admin any" on public.entries for insert to authenticated
  with check ((select public.app_role_level()) >= 3 or ((select public.app_role_level()) = 2 and status = 'draft'));
create policy "entries: editor updates drafts, admin any" on public.entries for update to authenticated
  using ((select public.app_role_level()) >= 3 or ((select public.app_role_level()) = 2 and status = 'draft'))
  with check ((select public.app_role_level()) >= 3 or ((select public.app_role_level()) = 2 and status = 'draft'));
create policy "entries: admin deletes" on public.entries for delete to authenticated
  using ((select public.app_role_level()) >= 3);

create policy "roles: read own or admin" on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.app_role_level()) >= 3);
create policy "roles: admin manages" on public.admin_roles for all to authenticated
  using ((select public.app_role_level()) >= 3) with check ((select public.app_role_level()) >= 3);

create policy "audit: admin reads" on public.audit_log for select to authenticated
  using ((select public.app_role_level()) >= 3);

-- Defense in depth on grants (RLS already denies).
revoke insert, update, delete on public.audit_log from anon, authenticated;
revoke insert, update, delete on public.category_schemas from anon, authenticated;
revoke insert, update, delete on public.admin_roles from anon;
revoke insert, update, delete on public.entries from anon;
revoke execute on function public.entries_before_write() from public, anon, authenticated;
revoke execute on function public.audit_write() from public, anon, authenticated;
revoke execute on function public.admin_roles_keep_one_admin() from public, anon, authenticated;
