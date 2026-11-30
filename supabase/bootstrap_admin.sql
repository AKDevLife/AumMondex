-- Grant the FIRST admin (run once in Supabase SQL editor after that user has signed up / been invited).
-- Later admins are granted from SQL or by an existing admin (RLS: only admins manage admin_roles).
insert into public.admin_roles (user_id, role)
select id, 'admin' from auth.users where email = '<your-email@example.com>'
on conflict (user_id) do update set role = excluded.role;
