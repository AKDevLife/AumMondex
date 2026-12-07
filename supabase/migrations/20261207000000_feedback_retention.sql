-- Feedback retention (privacy policy /privacy §4): delete feedback older than 12 months, every day.
-- The audit trigger copies each deleted row (message, contact) into audit_log, so the purge also removes
-- every audit row of the purged feedback ids and leaves one summary row (a count, no personal data).

create extension if not exists pg_cron;

create or replace function app_private.purge_old_feedback() returns integer
language plpgsql set search_path = '' as $$
declare
  ids text[];
  n integer;
begin
  with d as (delete from public.feedback where created_at < now() - interval '12 months' returning id)
  select coalesce(array_agg(id::text), '{}'), count(*) into ids, n from d;
  if n > 0 then
    delete from public.audit_log where target_table = 'feedback' and target_id = any (ids);
    insert into public.audit_log (actor, actor_email, action, target_table, target_id, before, after)
    values (null, null, 'retention_purge', 'feedback', n || ' rows', null,
            jsonb_build_object('count', n, 'older_than', '12 months'));
  end if;
  return n;
end;
$$;
revoke execute on function app_private.purge_old_feedback() from public, anon, authenticated;

-- 03:23 Asia/Bangkok daily (after db-backup at 02:17). cron.schedule upserts by job name.
select cron.schedule('feedback-retention', '23 20 * * *', 'select app_private.purge_old_feedback()');
