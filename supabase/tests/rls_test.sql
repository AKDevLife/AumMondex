-- RLS / RBAC / validation / audit tests. Runs in a transaction and ROLLS BACK (no data left behind).
-- Run via SQL editor or MCP execute_sql; returns one row per check with pass=true/false.
begin;
create temp table t_results (n serial, name text, pass boolean, info text) on commit drop;
grant all on t_results to anon, authenticated; grant usage on sequence t_results_n_seq to anon, authenticated;

-- test users
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'it-admin@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000e', 'it-editor@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000f', 'it-viewer@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000000', 'it-nobody@example.test', 'authenticated', 'authenticated');
insert into public.admin_roles (user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', 'admin'),
  ('00000000-0000-0000-0000-00000000000e', 'editor'),
  ('00000000-0000-0000-0000-00000000000f', 'viewer');
-- promotions may be live in production: switch them off for these tests (rolled back)
do $$ begin if to_regclass('public.vip_promotions') is not null then execute 'update public.vip_promotions set enabled = false'; end if; end $$;
insert into public.entries (id, category_id, status, fields) values
  ('it-pub', 'food', 'published', '{"name":"pub"}'), ('it-draft', 'food', 'draft', '{"name":"draft"}');

create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  if p_uid is null then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'email', 'it@example.test', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
  end if;
end $$;
create or replace function pg_temp.ok(p_name text, p_pass boolean, p_info text default null) returns void language sql as $$
  insert into t_results (name, pass, info) values (p_name, p_pass, p_info);
$$;
-- try(sql) → error code or 'ok' (+ row count)
create or replace function pg_temp.try(p_sql text) returns text language plpgsql as $$
declare n int;
begin execute p_sql; get diagnostics n = row_count; return 'ok:' || n;
exception when others then return sqlstate; end $$;

-- anon
select pg_temp.act(null);
select pg_temp.ok('anon sees only published', (select array_agg(id order by id) from public.entries where id like 'it-%') = array['it-pub']);
select pg_temp.ok('anon cannot insert', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-x','food','{"name":"x"}')$$) = '42501');
select pg_temp.ok('anon cannot read audit', (select count(*) from public.audit_log) = 0);
select pg_temp.ok('anon cannot read roles', (select count(*) from public.admin_roles) = 0);
-- MFA: admin with password-only session (aal1) has no privileges
reset role;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000a', 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
select pg_temp.ok('aal1 admin sees no drafts', (select count(*) from public.entries where status = 'draft') = 0);
select pg_temp.ok('aal1 admin cannot insert', pg_temp.try($$insert into public.entries (id, category_id, status, fields) values ('it-aal1','food','draft','{"name":"x"}')$$) = '42501');
select pg_temp.ok('aal1 admin cannot read audit', (select count(*) from public.audit_log) = 0);
reset role;

-- signed-in without role
select pg_temp.act('00000000-0000-0000-0000-000000000000');
select pg_temp.ok('no-role sees only published', (select count(*) from public.entries where id like 'it-%') = 1);
select pg_temp.ok('no-role cannot insert', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-x','food','{"name":"x"}')$$) = '42501');
select pg_temp.ok('no-role cannot self-grant admin', pg_temp.try($$insert into public.admin_roles (user_id, role) values ('00000000-0000-0000-0000-000000000000','admin')$$) = '42501');
reset role;

-- viewer
select pg_temp.act('00000000-0000-0000-0000-00000000000f');
select pg_temp.ok('viewer sees drafts', (select count(*) from public.entries where id like 'it-%') = 2);
select pg_temp.ok('viewer cannot insert', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-x','food','{"name":"x"}')$$) = '42501');
select pg_temp.ok('viewer update affects 0 rows', pg_temp.try($$update public.entries set fields='{"name":"h"}' where id='it-draft'$$) = 'ok:0');
reset role;

-- editor
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('editor inserts draft', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-ed','food','{"name":"ed"}')$$) = 'ok:1');
select pg_temp.ok('editor cannot insert published', pg_temp.try($$insert into public.entries (id, category_id, status, fields) values ('it-ep','food','published','{"name":"p"}')$$) = '42501');
select pg_temp.ok('editor cannot publish', pg_temp.try($$update public.entries set status='published' where id='it-ed'$$) = '42501');
select pg_temp.ok('editor cannot edit published', pg_temp.try($$update public.entries set fields='{"name":"h"}' where id='it-pub'$$) = 'ok:0');
select pg_temp.ok('editor cannot delete', pg_temp.try($$delete from public.entries where id='it-ed'$$) = 'ok:0');
select pg_temp.ok('editor cannot read audit', (select count(*) from public.audit_log) = 0);
select pg_temp.ok('editor cannot change roles', pg_temp.try($$update public.admin_roles set role='admin' where user_id='00000000-0000-0000-0000-00000000000e'$$) = 'ok:0');
select pg_temp.ok('server validation: bad enum', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-v1','food','{"name":"x","spice":"volcano"}')$$) = '23514');
select pg_temp.ok('server validation: unknown field', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-v2','food','{"name":"x","hack":1}')$$) = '23514');
select pg_temp.ok('server validation: required', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-v3','food','{}')$$) = '23514');
select pg_temp.ok('server validation: tool category', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-v4','random-number','{}')$$) = '23514');
select pg_temp.ok('bad id rejected', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('Bad ID','food','{"name":"x"}')$$) = '23514');
select pg_temp.ok('duplicate id rejected', pg_temp.try($$insert into public.entries (id, category_id, fields) values ('it-ed','food','{"name":"x"}')$$) = '23505');
select pg_temp.ok('category immutable', pg_temp.try($$update public.entries set category_id='movie' where id='it-ed'$$) = '23514');
select pg_temp.ok('audit not writable', pg_temp.try($$insert into public.audit_log (action, target_table, target_id) values ('x','x','x')$$) = '42501');
reset role;

-- admin
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok('admin publishes', pg_temp.try($$update public.entries set status='published' where id='it-ed'$$) = 'ok:1');
select pg_temp.ok('admin deletes', pg_temp.try($$delete from public.entries where id='it-draft'$$) = 'ok:1');
select pg_temp.ok('admin reads audit (insert/publish/delete logged)',
  (select array_agg(distinct action order by action) from public.audit_log where target_id in ('it-ed','it-draft')) @> array['delete','insert','publish']);
select pg_temp.ok('audit has actor', (select bool_and(actor = '00000000-0000-0000-0000-00000000000a') from public.audit_log where target_id='it-ed' and action='publish'));
select pg_temp.ok('admin cannot tamper audit', pg_temp.try($$delete from public.audit_log$$) = '42501');
select pg_temp.ok('cannot remove last admin', pg_temp.try($$update public.admin_roles set role='viewer' where user_id='00000000-0000-0000-0000-00000000000a'$$) = '23514');
select pg_temp.ok('admin grants role', pg_temp.try($$update public.admin_roles set role='editor' where user_id='00000000-0000-0000-0000-00000000000f'$$) = 'ok:1');
select pg_temp.ok('created_by/updated_by set by server', (select created_by = '00000000-0000-0000-0000-00000000000e' and updated_by = '00000000-0000-0000-0000-00000000000a' from public.entries where id='it-ed'));
reset role;

-- feedback: anon submits only via submit_feedback (10/IP/day), staff read, editor updates status, admin deletes
-- (the 'last admin' check may have demoted the test admin when a real admin exists; restore it)
update public.admin_roles set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000a';
select set_config('request.headers', '{"cf-connecting-ip":"198.51.100.7"}', true);
select pg_temp.act(null);
select pg_temp.ok('anon submits feedback', (public.submit_feedback('new_tool', 'it-feedback อยากได้เครื่องมือแปลงสกุลเงิน', '/calc-vat') ->> 'remaining') = '9');
select pg_temp.ok('anon cannot read feedback', pg_temp.try($$select * from public.feedback$$) = '42501');
select pg_temp.ok('anon cannot insert feedback directly', pg_temp.try($$insert into public.feedback (kind, message) values ('bug','hello world')$$) = '42501');
select pg_temp.ok('feedback: invalid kind rejected', pg_temp.try($$select public.submit_feedback('hack', 'hello world')$$) = '22023');
select pg_temp.ok('feedback: too short rejected', pg_temp.try($$select public.submit_feedback('bug', '  hi ')$$) = '22023');
select pg_temp.ok('feedback: 9 more allowed', (select count(*) from generate_series(1, 9) g where pg_temp.try(format($$select public.submit_feedback('other', 'it-feedback %s')$$, g)) = 'ok:1') = 9);
select pg_temp.ok('feedback: 11th from same IP is 429', pg_temp.try($$select public.submit_feedback('other', 'it-feedback over')$$) = 'PT429');
select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.9"}', true);
select pg_temp.ok('feedback: other IP still allowed', pg_temp.try($$select public.submit_feedback('bug', 'it-feedback other ip')$$) = 'ok:1');
select pg_temp.ok('anon cannot read rate table', pg_temp.try($$select * from app_private.feedback_rate$$) = '42501');
select pg_temp.ok('anon cannot read pepper', pg_temp.try($$select * from app_private.secrets$$) = '42501');
reset role;
select pg_temp.ok('no IP stored', (select bool_and(ip_hash !~ '198\.51|203\.0') from app_private.feedback_rate));
select pg_temp.act('00000000-0000-0000-0000-000000000000');
select pg_temp.ok('no-role sees no feedback', (select count(*) from public.feedback) = 0);
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000f');
select pg_temp.ok('viewer reads feedback', (select count(*) from public.feedback where message like 'it-feedback%') = 11);
select pg_temp.ok('viewer cannot update feedback', pg_temp.try($$update public.feedback set status='done' where message like 'it-feedback%'$$) = 'ok:0');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('editor updates feedback status', pg_temp.try($$update public.feedback set status='in_progress', admin_note='รับเรื่อง' where message like 'it-feedback อยาก%'$$) = 'ok:1');
select pg_temp.ok('editor cannot rewrite message', pg_temp.try($$update public.feedback set message='changed text' where message like 'it-feedback%'$$) = '42501');
select pg_temp.ok('editor cannot delete feedback', pg_temp.try($$delete from public.feedback where message like 'it-feedback%'$$) = 'ok:0');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok('admin deletes feedback', pg_temp.try($$delete from public.feedback where message like 'it-feedback%'$$) = 'ok:11');
select pg_temp.ok('feedback changes audited', (select count(*) from public.audit_log where target_table = 'feedback') >= 12);
reset role;

-- retention checks (migration 20261207000000)
insert into public.feedback (kind, message, contact, created_at) values
  ('other', 'it-retention old message', 'old@example.test', now() - interval '13 months'),
  ('other', 'it-retention recent message', 'recent@example.test', now() - interval '11 months');
update public.feedback set status = 'done' where message = 'it-retention old message';
select pg_temp.ok('purge deletes only >12 months', app_private.purge_old_feedback() = 1);
select pg_temp.ok('old feedback gone', not exists (select 1 from public.feedback where message = 'it-retention old message'));
select pg_temp.ok('recent feedback kept', exists (select 1 from public.feedback where message = 'it-retention recent message'));
select pg_temp.ok('no audit copy of purged contact', not exists (select 1 from public.audit_log where target_table = 'feedback' and (coalesce(before::text,'') || coalesce(after::text,'')) like '%old@example.test%'));
select pg_temp.ok('purge summary audited', exists (select 1 from public.audit_log where action = 'retention_purge' and (after->>'count')::int = 1));
select pg_temp.ok('second purge is a no-op', app_private.purge_old_feedback() = 0);
select pg_temp.ok('cron job scheduled', exists (select 1 from cron.job where jobname = 'feedback-retention' and schedule = '23 20 * * *'));
set local role anon;
select pg_temp.ok('anon cannot run purge', pg_temp.try($$select app_private.purge_old_feedback()$$) = '42501');
reset role;
set local role authenticated;
select pg_temp.ok('authenticated cannot run purge', pg_temp.try($$select app_private.purge_old_feedback()$$) = '42501');
reset role;

-- VIP (migration 20261207000100)
reset role;
select set_config('request.headers', '{"cf-connecting-ip":"198.51.100.21"}', true);
select pg_temp.act(null);
select pg_temp.ok('anon reads VIP price', public.vip_price() = 39);
select pg_temp.ok('anon submits VIP request', (public.submit_vip_request(' IT-Vip@Example.test ', 'JPEG') ->> 'path') ~ '^[0-9a-f-]{36}\.jpg$');
select pg_temp.ok('VIP: invalid email rejected', pg_temp.try($$select public.submit_vip_request('not-an-email', 'png')$$) = '22023');
select pg_temp.ok('VIP: invalid file type rejected', pg_temp.try($$select public.submit_vip_request('a@b.test', 'pdf')$$) = '22023');
select pg_temp.ok('VIP: 4 more allowed', (select count(*) from generate_series(1, 4) g where pg_temp.try(format($$select public.submit_vip_request('it-vip%s@example.test', 'png')$$, g)) = 'ok:1') = 4);
select pg_temp.ok('VIP: 6th from same IP is 429', pg_temp.try($$select public.submit_vip_request('it-over@example.test', 'png')$$) = 'PT429');
select pg_temp.ok('anon cannot read VIP requests', pg_temp.try($$select * from public.vip_requests$$) = '42501');
select pg_temp.ok('anon cannot read VIP members', pg_temp.try($$select * from public.vip_members$$) = '42501');
select pg_temp.ok('anon cannot review VIP', pg_temp.try($$select public.review_vip_request(1, true)$$) = '42501');
reset role;
select pg_temp.ok('VIP request stored lowercased with price', (select count(*) from public.vip_requests where email = 'it-vip@example.test' and amount = 39 and status = 'pending') = 1);
-- slip upload policy
create temp table t_vip as select slip_path from public.vip_requests where email = 'it-vip@example.test';
grant select on t_vip to anon, authenticated;
select pg_temp.act(null);
select pg_temp.ok('anon uploads slip to own request path', pg_temp.try(format($$insert into storage.objects (bucket_id, name) values ('vip-slips', %L)$$, (select slip_path from t_vip limit 1))) = 'ok:1');
select pg_temp.ok('anon cannot upload to a random path', pg_temp.try($$insert into storage.objects (bucket_id, name) values ('vip-slips', '00000000-0000-0000-0000-000000000000.png')$$) = '42501');
select pg_temp.ok('anon cannot read slips', (select count(*) from storage.objects where bucket_id = 'vip-slips') = 0);
reset role;
update public.vip_requests set created_at = now() - interval '20 minutes' where email = 'it-vip1@example.test';
insert into t_vip select slip_path from public.vip_requests where email = 'it-vip1@example.test';
select pg_temp.act(null);
select pg_temp.ok('anon cannot upload after 15 minutes', pg_temp.try(format($$insert into storage.objects (bucket_id, name) values ('vip-slips', %L)$$, (select slip_path from t_vip offset 1 limit 1))) in ('42501'));
reset role;
-- staff
select pg_temp.act('00000000-0000-0000-0000-00000000000f');
select pg_temp.ok('viewer reads VIP requests', (select count(*) from public.vip_requests where email like 'it-vip%') = 5);
select pg_temp.ok('viewer reads slips', (select count(*) from storage.objects where bucket_id = 'vip-slips' and name = (select slip_path from t_vip limit 1)) = 1);
select pg_temp.ok('viewer cannot review VIP', pg_temp.try(format($$select public.review_vip_request(%s, true)$$, (select id from public.vip_requests where email = 'it-vip@example.test'))) = '42501');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('editor cannot review VIP', pg_temp.try(format($$select public.review_vip_request(%s, true)$$, (select id from public.vip_requests where email = 'it-vip@example.test'))) = '42501');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok('admin approves VIP (+1 month)', (select v between now() + interval '1 month' - interval '1 minute' and now() + interval '1 month' + interval '1 minute' from (select (public.review_vip_request((select id from public.vip_requests where email = 'it-vip@example.test'), true) ->> 'vip_until')::timestamptz as v offset 0) s));
select pg_temp.ok('cannot review twice', pg_temp.try(format($$select public.review_vip_request(%s, false)$$, (select id from public.vip_requests where email = 'it-vip@example.test'))) = '22023');
select pg_temp.ok('admin rejects with note', (public.review_vip_request((select id from public.vip_requests where email = 'it-vip2@example.test'), false, 'สลิปไม่ตรง') ->> 'ok') = 'true');
reset role;
insert into public.vip_requests (email, slip_path, amount) values ('it-vip@example.test', gen_random_uuid() || '.png', 39);
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok('renewal extends from current expiry', (select (public.review_vip_request((select max(id) from public.vip_requests where email = 'it-vip@example.test'), true) ->> 'vip_until')::timestamptz > now() + interval '57 days'));
select pg_temp.ok('VIP review audited', (select count(*) from public.audit_log where target_table in ('vip_requests', 'vip_members')) >= 4);
reset role;
-- member reads only own row
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"IT-VIP@example.test","aal":"aal1"}', true);
set local role authenticated;
select pg_temp.ok('member sees own VIP row', (select count(*) from public.vip_members where email = 'it-vip@example.test' and vip_until > now()) = 1);
select pg_temp.ok('member sees no other rows', (select count(*) from public.vip_members) = 1);
select pg_temp.ok('member cannot read requests', (select count(*) from public.vip_requests) = 0);
select pg_temp.ok('member cannot write VIP', pg_temp.try($$update public.vip_members set vip_until = now() + interval '10 years'$$) = '42501');
reset role;
update public.vip_requests set created_at = now() - interval '2 days' where email in ('it-vip3@example.test', 'it-vip@example.test') and status = 'pending';
select pg_temp.ok('stale request without slip purged', app_private.purge_stale_vip_requests() = 1);
select pg_temp.ok('stale request row gone', not exists (select 1 from public.vip_requests where email = 'it-vip3@example.test'));
select pg_temp.ok('VIP cron jobs scheduled', (select count(*) from cron.job where jobname in ('vip-stale-requests', 'feedback-retention')) = 2);

-- VIP device binding (migration 20261207000200)
reset role;
insert into public.vip_members (email, vip_until) values ('it-dev@example.test', now() + interval '10 days'), ('it-exp@example.test', now() - interval '1 day');
insert into storage.objects (bucket_id, name) values ('vip-assets', 'music/it-test.mp3');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"it-dev@example.test","session_id":"11111111-1111-1111-1111-111111111111"}', true);
set local role authenticated;
select pg_temp.ok('device: unclaimed is not current', (public.my_vip() ->> 'current')::boolean = false and (public.my_vip() ->> 'claimed')::boolean = false);
select pg_temp.ok('device: unclaimed cannot read VIP assets', (select count(*) from storage.objects where bucket_id = 'vip-assets') = 0);
select pg_temp.ok('device: claim makes session current', (public.claim_vip_device() ->> 'current')::boolean);
select pg_temp.ok('device: current VIP reads VIP assets', exists (select 1 from storage.objects where bucket_id = 'vip-assets' and name = 'music/it-test.mp3'));
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"it-dev@example.test","session_id":"22222222-2222-2222-2222-222222222222"}', true);
set local role authenticated;
select pg_temp.ok('device: second device claims (latest wins)', (public.claim_vip_device() ->> 'current')::boolean);
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"it-dev@example.test","session_id":"11111111-1111-1111-1111-111111111111"}', true);
set local role authenticated;
select pg_temp.ok('device: first device no longer current', (public.my_vip() ->> 'current')::boolean = false and (public.my_vip() ->> 'claimed')::boolean);
select pg_temp.ok('device: replaced device cannot read VIP assets', (select count(*) from storage.objects where bucket_id = 'vip-assets') = 0);
select pg_temp.ok('device: cannot upload VIP assets', pg_temp.try($$insert into storage.objects (bucket_id, name) values ('vip-assets', 'x/hack.mp3')$$) = '42501');
select pg_temp.ok('device: cannot set own session directly', pg_temp.try($$update public.vip_members set current_session = '11111111-1111-1111-1111-111111111111'$$) = '42501');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated","email":"it-exp@example.test","session_id":"33333333-3333-3333-3333-333333333333"}', true);
set local role authenticated;
select pg_temp.ok('device: expired VIP claims but cannot read assets', (public.claim_vip_device() ->> 'current')::boolean and (select count(*) from storage.objects where bucket_id = 'vip-assets') = 0);
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated","email":"it-none@example.test","session_id":"44444444-4444-4444-4444-444444444444"}', true);
set local role authenticated;
select pg_temp.ok('device: non-member gets empty status', (public.claim_vip_device() ->> 'vip_until') is null and (public.my_vip() ->> 'current')::boolean = false);
reset role;
select pg_temp.act(null);
select pg_temp.ok('device: anon cannot call my_vip', pg_temp.try($$select public.my_vip()$$) = '42501');
reset role;
select pg_temp.ok('device: vip_members in realtime publication', exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'vip_members'));

-- VIP promotions
select pg_temp.act(null);
select pg_temp.ok('promo: anon sees null when none active', public.vip_promotion() is null);
select pg_temp.ok('promo: anon cannot read table', pg_temp.try($$select 1 from public.vip_promotions$$) = '42501');
select pg_temp.ok('promo: anon cannot insert', pg_temp.try($$insert into public.vip_promotions (name, starts_at, ends_at) values ('x', now(), now() + interval '1 day')$$) = '42501');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000f');
select pg_temp.ok('promo: viewer cannot insert', pg_temp.try($$insert into public.vip_promotions (name, starts_at, ends_at) values ('x', now(), now() + interval '1 day')$$) = '42501');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select pg_temp.ok('promo: editor rejects unknown perk', pg_temp.try($$insert into public.vip_promotions (name, starts_at, ends_at, perks) values ('x', now(), now() + interval '1 day', '{hack}')$$) = '23514');
select pg_temp.ok('promo: editor creates', pg_temp.try($$insert into public.vip_promotions (name, starts_at, ends_at, perks, hide_payment) values ('it', now() - interval '1 hour', now() + interval '1 day', '{colors,skins}', true)$$) like 'ok:%');
reset role;
select pg_temp.act(null);
select pg_temp.ok('promo: anon sees merged perks', (public.vip_promotion() -> 'perks')::jsonb = '["colors","skins"]'::jsonb and (public.vip_promotion() ->> 'hidePayment')::boolean);
select pg_temp.ok('promo: anon can read pack bucket during pack promo', app_private.promo_pack_open());
reset role;
update public.vip_promotions set perks = '{colors}' where name = 'it';
select pg_temp.act(null);
select pg_temp.ok('promo: pack closed without pack perks', not app_private.promo_pack_open());
reset role;
update public.vip_promotions set starts_at = now() + interval '1 day', ends_at = now() + interval '2 day' where name = 'it';
select pg_temp.act(null);
select pg_temp.ok('promo: future promotion not active', public.vip_promotion() is null);
reset role;

-- VIP gifts (extra days for existing VIPs)
do $$ begin if exists (select 1 from information_schema.columns where table_name = 'vip_promotions' and column_name = 'bonus_days') then
  execute $q$insert into public.vip_promotions (name, starts_at, ends_at, bonus_days) values ('it-gift', now() - interval '1 hour', now() + interval '1 day', 7)$q$;
  update public.vip_members set current_session = '33333333-3333-3333-3333-333333333333' where email = 'it-exp@example.test';
  perform set_config('it.gift', (select max(id)::text from public.vip_promotions where name = 'it-gift'), true);
end if; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"it-dev@example.test","session_id":"22222222-2222-2222-2222-222222222222"}', true);
set local role authenticated;
select pg_temp.ok('gift: VIP sees claimable gift', json_array_length(public.my_vip_gifts()) = 1);
select pg_temp.ok('gift: claim extends by 7 days', public.claim_vip_gift((select (public.my_vip_gifts() -> 0 ->> 'id')::bigint)) > now() + interval '16 days');
select pg_temp.ok('gift: claimed gift disappears', json_array_length(public.my_vip_gifts()) = 0);
select pg_temp.ok('gift: cannot claim twice', pg_temp.try($$select public.claim_vip_gift(current_setting('it.gift')::bigint)$$) = '23505');
select pg_temp.ok('gift: cannot write claims directly', pg_temp.try($$insert into public.vip_gift_claims (promotion_id, email, days) values (1, 'it-dev@example.test', 99)$$) = '42501');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"it-dev@example.test","session_id":"11111111-1111-1111-1111-111111111111"}', true);
set local role authenticated;
select pg_temp.ok('gift: replaced device cannot claim', json_array_length(public.my_vip_gifts()) = 0);
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated","email":"it-exp@example.test","session_id":"33333333-3333-3333-3333-333333333333"}', true);
set local role authenticated;
select pg_temp.ok('gift: expired before promotion is not eligible', json_array_length(public.my_vip_gifts()) = 0);
reset role;
select pg_temp.act(null);
select pg_temp.ok('gift: anon cannot claim', pg_temp.try($$select public.claim_vip_gift(1)$$) = '42501');
reset role;

select n, name, pass, info from t_results order by n;
rollback;
