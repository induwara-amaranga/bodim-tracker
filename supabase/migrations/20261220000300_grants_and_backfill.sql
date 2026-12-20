-- Newer Supabase projects don't grant table access to the API roles automatically.
-- service_role (cron, emails, confirm links) needs full access; it bypasses RLS by design.
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

-- Same grants for tables and functions created by later migrations. RLS still applies to anon/authenticated.
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;
alter default privileges in schema public grant select on tables to anon, authenticated;
alter default privileges in schema public grant insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated;

-- Accounts created before the on_auth_user_created trigger existed have no profile row.
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')
  from auth.users u
 where not exists (select 1 from public.profiles p where p.id = u.id);
