-- Username + password accounts. Email and Google are optional extras a user can add later.
-- Run this in the Supabase SQL Editor BEFORE deploying the app version that uses it.
begin;

alter table public.profiles add column username text;
alter table public.profiles add constraint profiles_username_key unique (username);
alter table public.profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');

-- Supabase Auth needs an email on every account, so username accounts get a placeholder that can never
-- receive mail (".invalid" is reserved). Keep in step with PLACEHOLDER_DOMAIN in web/lib/username.ts.
create function public.is_placeholder_email(e text) returns boolean
language sql immutable as $$ select coalesce(e like '%@username.bodimtracker.invalid', false) $$;

-- Sign-up: the username comes from the placeholder, in the same transaction, so two people can't take one name.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare placeholder boolean := is_placeholder_email(new.email);
begin
  insert into public.profiles (id, email, username, full_name)
  values (
    new.id,
    case when placeholder then null else new.email end,
    case when placeholder then split_part(new.email, '@', 1) end,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  );
  return new;
end $$;

-- Adding or changing an email must reach profiles too: notifications are sent to profiles.email.
create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set email = case when is_placeholder_email(new.email) then null else new.email end
   where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Slows down password guessing and bulk sign-ups. Only the server (service_role) can touch it.
create table public.auth_attempts (
  id  bigint generated always as identity primary key,
  key text not null,
  at  timestamptz not null default now()
);
create index auth_attempts_key_idx on public.auth_attempts (key, at);
alter table public.auth_attempts enable row level security;
revoke all on public.auth_attempts from anon, authenticated;
grant all on public.auth_attempts to service_role;

commit;
