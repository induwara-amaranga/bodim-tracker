-- Run once in the Supabase SQL Editor after `supabase db push` (db push does not run seeds).
insert into public.universities (slug, name, short_name, location) values
  ('peradeniya', 'University of Peradeniya', 'UoP',
   'SRID=4326;POINT(80.5966 7.2549)')   -- check this point in OSM and use the main gate or library
on conflict (slug) do nothing;

-- After you first sign in on the site, make yourself admin:
-- update public.profiles set role = 'admin' where email = '<your email>';
