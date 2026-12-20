-- Small additions the web app needs on top of the guide's schema.

-- Photo captions shown in the gallery ("Front", "Room A", ...).
alter table public.property_photos
  add column caption text not null default 'Photo' check (char_length(caption) <= 60);

-- Owners can't read students' profiles (RLS), so the enquiry keeps the name the student sent it under.
alter table public.enquiries
  add column student_name text check (char_length(student_name) <= 80);

-- PostgREST returns geography columns as hex WKB. These computed columns give plain numbers:
--   .from("properties").select("*, lat, lng")
--   .from("property_private").select("*, exact_lat, exact_lng")
create function public.lat(public.properties) returns double precision
language sql stable set search_path = public, extensions as $$
  select st_y($1.location::geometry);
$$;
create function public.lng(public.properties) returns double precision
language sql stable set search_path = public, extensions as $$
  select st_x($1.location::geometry);
$$;
create function public.exact_lat(public.property_private) returns double precision
language sql stable set search_path = public, extensions as $$
  select st_y($1.exact_location::geometry);
$$;
create function public.exact_lng(public.property_private) returns double precision
language sql stable set search_path = public, extensions as $$
  select st_x($1.exact_location::geometry);
$$;
