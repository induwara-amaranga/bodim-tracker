-- Initial schema: tables, triggers, functions and search (MVP guide sections 6.2–6.4).

-- ============ Extensions & types ============
create extension if not exists postgis with schema extensions;

create type user_role      as enum ('student', 'owner', 'admin');
create type gender_policy  as enum ('male', 'female', 'mixed');
create type listing_status as enum ('draft', 'pending', 'approved', 'rejected', 'suspended');
create type room_type      as enum ('single', 'shared');   -- beds per room says how shared
create type room_status    as enum ('available', 'reserved', 'occupied');
create type bill_policy    as enum ('included', 'separate', 'fixed');
create type enquiry_status as enum ('new', 'replied', 'closed');
create type contact_kind   as enum ('whatsapp', 'call');
create type report_reason  as enum ('not_available', 'wrong_price', 'fake_photos', 'wrong_location', 'scam', 'other');
create type review_status  as enum ('pending', 'approved', 'rejected');

-- ============ Profiles ============
create table public.profiles (
  id             uuid primary key references auth.users on delete cascade,
  email          text,
  role           user_role not null default 'student',
  full_name      text,
  phone          text,
  whatsapp       text,
  created_at     timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ============ Universities ============
create table public.universities (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique not null,          -- 'peradeniya'
  name       text not null,
  short_name text not null,                 -- 'UoP'
  location   extensions.geography(point, 4326) not null
);

-- ============ Properties (the public listing) ============
create table public.properties (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid references public.profiles(id) on delete set null,
  managed_by_admin    boolean not null default false,
  university_id       uuid not null references public.universities(id),
  title               text not null check (char_length(title) between 5 and 80),
  description         text check (char_length(description) <= 2000),
  area                text not null,                       -- 'Hindagala', 'Kandy Road'...
  address_hint        text,                                -- 'Near Hindagala temple' (public)
  location            extensions.geography(point, 4326),   -- PUBLIC location (exact or ~200 m), set by trigger
  show_exact_location boolean not null default true,
  gender_policy       gender_policy not null,
  facilities          text[] not null default '{}',        -- see lib/facilities.ts
  house_rules         text check (char_length(house_rules) <= 1500),
  advance_amount      integer check (advance_amount >= 0), -- LKR
  advance_months      numeric(3,1),                        -- e.g. 2 months' rent
  electricity         bill_policy not null default 'separate',
  electricity_note    text,                                -- 'Rs. 1,000 fixed', 'shared by meter'
  water               bill_policy not null default 'included',
  water_note          text,
  other_charges       text,
  status              listing_status not null default 'draft',
  rejection_reason    text,
  verified_at         timestamptz,
  verified_note       text,                                -- admin: 'Called owner, visited 2027-01-10'
  last_confirmed_at   timestamptz not null default now(),
  reminder_sent_at    timestamptz,
  rating_avg          numeric(2,1),                        -- approved reviews only; kept by trigger
  rating_count        integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index properties_location_idx on public.properties using gist (location);
create index properties_status_idx   on public.properties (status, university_id, last_confirmed_at);
create index properties_owner_idx    on public.properties (owner_id);
create index properties_facilities_idx on public.properties using gin (facilities);

-- ============ Private details (never publicly readable) ============
create table public.property_private (
  property_id     uuid primary key references public.properties(id) on delete cascade,
  contact_name    text not null,
  phone           text not null check (phone ~ '^\+94[0-9]{9}$'),
  whatsapp        text check (whatsapp ~ '^\+94[0-9]{9}$'),
  exact_location  extensions.geography(point, 4326) not null,
  pin_set         boolean not null default false,  -- false until the owner places the pin (step 3)
  claim_code      text unique,                    -- for admin-managed listings
  admin_notes     text
);

-- ============ Rooms ============
create table public.rooms (
  id             uuid primary key default gen_random_uuid(),
  property_id    uuid not null references public.properties(id) on delete cascade,
  label          text not null,                    -- 'Room A (upstairs)'
  room_type      room_type not null,
  total_beds     smallint not null check (total_beds between 1 and 12),   -- people the room holds
  vacant_beds    smallint not null check (vacant_beds >= 0),
  floor_area_sqft smallint not null check (floor_area_sqft between 30 and 1000),
  rent_min       integer not null check (rent_min between 1000 and 200000), -- LKR per person per month
  rent_max       integer not null check (rent_max <= 200000),
  rent_note      text check (char_length(rent_note) <= 120),   -- 'Rs. 12,000 with meals'
  attached_bath  boolean not null default false,
  available_from date not null default current_date,
  status         room_status not null default 'available',
  updated_at     timestamptz not null default now(),
  constraint vacant_le_total check (vacant_beds <= total_beds),
  constraint rent_range check (rent_max >= rent_min),
  constraint single_is_one_bed check (room_type <> 'single' or total_beds = 1),
  constraint occupied_means_full check (status <> 'occupied' or vacant_beds = 0)
);
create index rooms_property_idx on public.rooms (property_id);
create index rooms_search_idx   on public.rooms (status, rent_min, rent_max);

-- ============ Photos ============
create table public.property_photos (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  storage_path text not null unique,       -- '{uploader_uid}/{property_id}/{uuid}.jpg'
  sort_order   smallint not null default 0,
  created_at   timestamptz not null default now()
);

-- ============ Enquiries ============
create table public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  property_id   uuid not null references public.properties(id) on delete cascade,
  room_id       uuid references public.rooms(id) on delete set null,
  student_id    uuid not null references public.profiles(id) on delete cascade,
  student_phone text,
  message       text not null check (char_length(message) between 5 and 1000),
  status        enquiry_status not null default 'new',
  created_at    timestamptz not null default now()
);
create index enquiries_property_idx on public.enquiries (property_id, created_at desc);

-- ============ Contact clicks (the main traction metric) ============
create table public.contact_events (
  id          bigint generated always as identity primary key,
  property_id uuid not null references public.properties(id) on delete cascade,
  kind        contact_kind not null,
  user_id     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index contact_events_property_idx on public.contact_events (property_id, created_at desc);

-- ============ Reports ============
create table public.listing_reports (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason      report_reason not null,
  details     text check (char_length(details) <= 1000),
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

-- ============ Ratings & reviews ============
create table public.reviews (
  id               uuid primary key default gen_random_uuid(),
  property_id      uuid not null references public.properties(id) on delete cascade,
  student_id       uuid not null references public.profiles(id) on delete cascade,
  display_name     text not null,               -- 'Kasun P.' or 'Peradeniya student' (anonymous)
  rating           smallint not null check (rating between 1 and 5),        -- overall, required
  cleanliness      smallint check (cleanliness between 1 and 5),
  value_for_money  smallint check (value_for_money between 1 and 5),
  landlord         smallint check (landlord between 1 and 5),
  safety           smallint check (safety between 1 and 5),
  body             text not null check (char_length(body) between 20 and 1500),
  stay_period      text not null check (char_length(stay_period) <= 40),    -- '2025–2026', 'Currently staying'
  status           review_status not null default 'pending',
  rejection_reason text,
  owner_reply      text check (char_length(owner_reply) <= 800),
  owner_replied_at timestamptz,
  flagged_at       timestamptz,                 -- owner asked the admin to look again
  flag_reason      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (property_id, student_id)              -- one review per student per boarding
);
create index reviews_property_idx on public.reviews (property_id, status, created_at desc);
create index reviews_queue_idx    on public.reviews (status) where status = 'pending' or flagged_at is not null;

-- updated_at
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();
create trigger rooms_touch before update on public.rooms
  for each row execute function public.touch_updated_at();
create trigger reviews_touch before update on public.reviews
  for each row execute function public.touch_updated_at();

-- Public location = exact, or snapped to a ~200 m grid when the owner prefers.
create function public.public_point(exact extensions.geography, exact_ok boolean)
returns extensions.geography language sql immutable set search_path = public, extensions as $$
  select case when exact_ok then exact
              else st_snaptogrid(exact::geometry, 0.002)::geography end;
$$;

create function public.sync_public_location() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  update properties p
     set location = public_point(new.exact_location, p.show_exact_location)
   where p.id = new.property_id;
  return new;
end $$;
create trigger property_private_sync after insert or update of exact_location on public.property_private
  for each row execute function public.sync_public_location();

create function public.resync_on_privacy_change() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.show_exact_location is distinct from old.show_exact_location then
    select public_point(pp.exact_location, new.show_exact_location) into new.location
      from property_private pp where pp.property_id = new.id;
  end if;
  return new;
end $$;
create trigger properties_privacy before update of show_exact_location on public.properties
  for each row execute function public.resync_on_privacy_change();

-- Any change to rooms counts as an availability confirmation.
create function public.bump_confirmed() returns trigger language plpgsql as $$
begin
  update public.properties set last_confirmed_at = now(), reminder_sent_at = null
   where id = coalesce(new.property_id, old.property_id);
  return coalesce(new, old);
end $$;
create trigger rooms_bump after insert or update or delete on public.rooms
  for each row execute function public.bump_confirmed();

-- Owners cannot approve or verify themselves or change ownership.
create function public.guard_property() returns trigger language plpgsql as $$
begin
  if public.is_admin() or auth.role() = 'service_role'
     or current_setting('app.bypass_guard', true) = 'on' then
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.managed_by_admin is distinct from old.managed_by_admin
     or new.verified_at is distinct from old.verified_at
     or new.verified_note is distinct from old.verified_note
     or new.rejection_reason is distinct from old.rejection_reason
     or new.rating_avg is distinct from old.rating_avg
     or new.rating_count is distinct from old.rating_count then
    raise exception 'Not allowed to change this field';
  end if;
  if new.status is distinct from old.status and not (
       (old.status in ('draft', 'rejected') and new.status = 'pending')   -- submit for review
    or (old.status in ('pending', 'approved') and new.status = 'draft')   -- withdraw / unpublish
  ) then
    raise exception 'Status change % -> % not allowed', old.status, new.status;
  end if;
  return new;
end $$;
create trigger properties_guard before update on public.properties
  for each row execute function public.guard_property();

-- Student/owner role choice. Only student -> owner is allowed; admin is set by hand in SQL.
create function public.become_owner() returns void
language sql security definer set search_path = public as $$
  update profiles set role = 'owner' where id = auth.uid() and role = 'student';
$$;

-- Owner claims an admin-managed listing with the code you gave them.
create function public.claim_property(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select property_id into v_id from property_private where claim_code = upper(trim(p_code));
  if v_id is null then raise exception 'Invalid code'; end if;
  perform set_config('app.bypass_guard', 'on', true);
  update profiles set role = 'owner' where id = auth.uid() and role = 'student';
  update properties set owner_id = auth.uid(), managed_by_admin = false where id = v_id;
  update property_private set claim_code = null where property_id = v_id;
  return v_id;
end $$;

-- Reveal contact details for an approved listing and log the click.
create function public.get_contact(p_property uuid, p_kind contact_kind)
returns table (contact_name text, phone text, whatsapp text)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from properties where id = p_property and status = 'approved') then
    return;
  end if;
  insert into contact_events (property_id, kind, user_id) values (p_property, p_kind, auth.uid());
  return query select pp.contact_name, pp.phone, coalesce(pp.whatsapp, pp.phone)
                 from property_private pp where pp.property_id = p_property;
end $$;

-- ---------- Reviews ----------

-- Students can write and edit only the review content. Any edit goes back to moderation.
-- Status, owner reply and flags change only through the admin or the RPCs below.
create function public.guard_review() returns trigger language plpgsql as $$
begin
  if public.is_admin() or auth.role() = 'service_role'
     or current_setting('app.bypass_guard', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.rejection_reason := null;
    new.owner_reply := null;  new.owner_replied_at := null;
    new.flagged_at := null;   new.flag_reason := null;
  else
    new.property_id := old.property_id;
    new.student_id := old.student_id;
    new.status := 'pending';                      -- re-moderate after every edit
    new.rejection_reason := null;
    new.owner_reply := old.owner_reply;  new.owner_replied_at := old.owner_replied_at;
    new.flagged_at := old.flagged_at;    new.flag_reason := old.flag_reason;
  end if;
  return new;
end $$;
create trigger reviews_guard before insert or update on public.reviews
  for each row execute function public.guard_review();

-- Keep properties.rating_avg / rating_count in step with approved reviews.
create function public.refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.property_id, old.property_id);
begin
  perform set_config('app.bypass_guard', 'on', true);
  update properties p
     set rating_avg = s.avg_rating, rating_count = s.cnt
    from (select round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as cnt
            from reviews where property_id = pid and status = 'approved') s
   where p.id = pid;
  perform set_config('app.bypass_guard', 'off', true);
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_rating();

-- Owner posts (or edits) one public reply to an approved review of their boarding.
create function public.reply_to_review(p_review uuid, p_reply text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select property_id into pid from reviews where id = p_review and status = 'approved';
  if pid is null or not public.can_manage(pid) then raise exception 'Not allowed'; end if;
  if char_length(coalesce(p_reply, '')) > 800 then raise exception 'Reply too long'; end if;
  perform set_config('app.bypass_guard', 'on', true);
  update reviews set owner_reply = nullif(trim(p_reply), ''), owner_replied_at = now()
   where id = p_review;
  perform set_config('app.bypass_guard', 'off', true);
end $$;

-- Owner asks the admin to look at a review again (owners can never delete reviews).
create function public.flag_review(p_review uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select property_id into pid from reviews where id = p_review;
  if pid is null or not public.can_manage(pid) then raise exception 'Not allowed'; end if;
  perform set_config('app.bypass_guard', 'on', true);
  update reviews set flagged_at = now(), flag_reason = left(p_reason, 500) where id = p_review;
  perform set_config('app.bypass_guard', 'off', true);
end $$;

-- Freshness bucket (also implemented in TS for the UI; keep them in sync).
create function public.freshness(ts timestamptz) returns text language sql stable as $$
  select case when ts > now() - interval '7 days'  then 'fresh'
              when ts > now() - interval '14 days' then 'aging'
              when ts > now() - interval '30 days' then 'stale'
              else 'expired' end;
$$;

create function public.search_listings(
  p_university     uuid,
  p_min_rent       integer          default null,  -- student's price range, per person / month
  p_max_rent       integer          default null,
  p_gender         gender_policy    default null,
  p_room_type      room_type        default null,  -- single | shared
  p_min_vacant     integer          default 1,     -- free beds needed
  p_max_room_beds  integer          default null,  -- at most N people sharing the room
  p_min_area_sqft  integer          default null,  -- room floor area
  p_min_people     integer          default null,  -- total people the boarding holds
  p_max_people     integer          default null,
  p_areas          text[]           default null,  -- 'Hindagala', 'Kandy Road', ...
  p_near_lat       double precision default null,  -- custom reference point (dropped pin);
  p_near_lng       double precision default null,  --   default is the university point
  p_max_distance_m integer          default null,
  p_facilities     text[]           default '{}',
  p_available_by   date             default null,
  p_min_rating     numeric          default null,
  p_sort           text             default 'distance',   -- distance | price | rating | fresh
  p_limit          integer          default 20,
  p_offset         integer          default 0
)
returns table (
  id uuid, title text, area text, gender_policy gender_policy, facilities text[],
  min_rent integer, max_rent integer, vacant_beds bigint, room_types room_type[],
  min_area_sqft integer, max_area_sqft integer, capacity bigint,
  distance_m integer, lat double precision, lng double precision,
  rating_avg numeric, rating_count integer,
  last_confirmed_at timestamptz, verified boolean, cover_path text, total_count bigint
)
language sql stable security invoker set search_path = public, extensions as $$
  with ref as (
    select coalesce(
             case when p_near_lat is not null and p_near_lng is not null
                  then st_setsrid(st_makepoint(p_near_lng, p_near_lat), 4326)::geography end,
             (select location from universities where id = p_university)) as location
  ),
  cap as (                               -- total people each boarding can hold (all rooms)
    select property_id, sum(total_beds) as capacity from rooms group by property_id
  ),
  mr as (                                -- rooms that pass every room-level filter
    select r.property_id,
           min(r.rent_min)                 as min_rent,
           max(r.rent_max)                 as max_rent,
           sum(r.vacant_beds)              as vacant_beds,
           array_agg(distinct r.room_type) as room_types,
           min(r.floor_area_sqft)::int     as min_area_sqft,
           max(r.floor_area_sqft)::int     as max_area_sqft
      from rooms r
     where r.status = 'available'
       and r.vacant_beds >= greatest(coalesce(p_min_vacant, 1), 1)
       and (p_max_rent      is null or r.rent_min <= p_max_rent)    -- ranges overlap
       and (p_min_rent      is null or r.rent_max >= p_min_rent)
       and (p_room_type     is null or r.room_type = p_room_type)
       and (p_max_room_beds is null or r.total_beds <= p_max_room_beds)
       and (p_min_area_sqft is null or r.floor_area_sqft >= p_min_area_sqft)
       and (p_available_by  is null or r.available_from <= p_available_by)
     group by r.property_id
  )
  select p.id, p.title, p.area, p.gender_policy, p.facilities,
         mr.min_rent, mr.max_rent, mr.vacant_beds, mr.room_types,
         mr.min_area_sqft, mr.max_area_sqft, cap.capacity,
         round(st_distance(p.location, ref.location))::int,
         st_y(p.location::geometry), st_x(p.location::geometry),
         p.rating_avg, p.rating_count,
         p.last_confirmed_at, p.verified_at is not null,
         (select ph.storage_path from property_photos ph
           where ph.property_id = p.id order by ph.sort_order limit 1),
         count(*) over ()
    from properties p
    join mr  on mr.property_id  = p.id
    join cap on cap.property_id = p.id
   cross join ref
   where p.status = 'approved'
     and p.university_id = p_university
     and p.location is not null
     and p.last_confirmed_at > now() - interval '30 days'
     and (p_gender is null or p.gender_policy = p_gender)
     and (p_areas is null or cardinality(p_areas) = 0 or p.area = any (p_areas))
     and (p_min_people is null or cap.capacity >= p_min_people)
     and (p_max_people is null or cap.capacity <= p_max_people)
     and p.facilities @> coalesce(p_facilities, '{}')
     and (p_max_distance_m is null or st_dwithin(p.location, ref.location, p_max_distance_m))
     and (p_min_rating is null or p.rating_avg >= p_min_rating)
   order by
     case when p_sort = 'price'  then mr.min_rent     end asc  nulls last,
     case when p_sort = 'rating' then p.rating_avg    end desc nulls last,
     case when p_sort = 'rating' then p.rating_count  end desc,
     case when p_sort = 'fresh'  then p.last_confirmed_at end desc nulls last,
     st_distance(p.location, ref.location) asc
   limit least(p_limit, 50) offset p_offset;
$$;

grant execute on function public.search_listings to anon, authenticated;
grant execute on function public.get_contact     to anon, authenticated;
grant execute on function public.become_owner, public.claim_property,
                          public.reply_to_review, public.flag_review to authenticated;
