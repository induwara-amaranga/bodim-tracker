-- Prices per person or for the whole bodim unit, reviews of a single bodim unit, and a 2-month
-- "is this still right?" check on every unit.
-- Run after 20261228000000_bodim_units.sql and BEFORE deploying the app version that uses it.
begin;

-- ============ Prices ============
create type public.rent_basis as enum ('person', 'unit');

-- rent_min / rent_max are what the owner typed, in this basis. Existing prices are per person.
alter table public.rooms add column rent_basis public.rent_basis not null default 'person';
alter table public.rooms drop constraint rooms_rent_min_check;
alter table public.rooms drop constraint rooms_rent_max_check;
alter table public.rooms add constraint rooms_rent_min_check check (rent_min >= 1000);
alter table public.rooms add constraint rooms_rent_max_check
  check (rent_max <= case when rent_basis = 'unit' then 2000000 else 200000 end);

-- Search compares every unit per person. Same rule as rentPerPerson() in web/lib/format.ts.
alter table public.rooms
  add column person_rent_min integer not null generated always as
    (case when rent_basis = 'unit' then round(rent_min::numeric / total_beds)::integer else rent_min end) stored,
  add column person_rent_max integer not null generated always as
    (case when rent_basis = 'unit' then round(rent_max::numeric / total_beds)::integer else rent_max end) stored;

-- Unchanged except that it reads the per-person prices, and no longer hides listings that
-- haven't been confirmed lately: the site marks them "Not updated since ..." instead.
create or replace function public.search_listings(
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
           min(r.person_rent_min)                 as min_rent,
           max(r.person_rent_max)                 as max_rent,
           sum(r.vacant_beds)              as vacant_beds,
           array_agg(distinct r.room_type) as room_types,
           min(r.floor_area_sqft)::int     as min_area_sqft,
           max(r.floor_area_sqft)::int     as max_area_sqft
      from rooms r
     where r.status = 'available'
       and r.vacant_beds >= greatest(coalesce(p_min_vacant, 1), 1)
       and (p_max_rent      is null or r.person_rent_min <= p_max_rent)    -- ranges overlap
       and (p_min_rent      is null or r.person_rent_max >= p_min_rent)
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

-- ============ Reviews of one bodim unit ============
-- room_id null + unit_label null = a review of the whole housing unit.
-- unit_label is kept when the owner deletes the unit, so deleting a unit never removes its reviews.
alter table public.reviews
  add column room_id    uuid references public.rooms(id) on delete set null,
  add column unit_label text;
create index reviews_room_idx on public.reviews (room_id);

-- One review per student per bodim unit, plus one of the housing unit as a whole.
alter table public.reviews drop constraint reviews_property_id_student_id_key;
create unique index reviews_one_per_unit on public.reviews (student_id, room_id) where room_id is not null;
create unique index reviews_one_per_property on public.reviews (property_id, student_id)
  where room_id is null and unit_label is null;

-- The unit must belong to the reviewed housing unit; its name is copied from there.
create function public.set_review_unit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.unit_label := null;
  if new.room_id is not null then
    select label into new.unit_label from rooms where id = new.room_id and property_id = new.property_id;
    if new.unit_label is null then raise exception 'That unit is not part of this boarding'; end if;
  end if;
  return new;
end $$;
create trigger reviews_unit before insert on public.reviews
  for each row execute function public.set_review_unit();

create function public.room_exists(p uuid) returns boolean
language sql volatile security definer set search_path = public as $$
  select exists (select 1 from rooms where id = p);
$$;

create or replace function public.guard_review() returns trigger language plpgsql as $$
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
  elsif old.room_id is not null and new.room_id is null and not public.room_exists(old.room_id) then
    -- The owner deleted the unit ("on delete set null"). The review itself, and its status, stay as they were.
    new := old;
    new.room_id := null;
  else
    new.property_id := old.property_id;
    new.student_id := old.student_id;
    new.room_id := old.room_id;  new.unit_label := old.unit_label;
    new.status := 'pending';                      -- re-moderate after every edit
    new.rejection_reason := null;
    new.owner_reply := old.owner_reply;  new.owner_replied_at := old.owner_replied_at;
    new.flagged_at := old.flagged_at;    new.flag_reason := old.flag_reason;
  end if;
  return new;
end $$;

-- ============ Confirming each unit every 2 months ============
-- Nothing is hidden. Any change by the owner, or their "No changes" button, counts. After 60 days the site shows
-- "Not updated since ...". Keep the 60 days in step with CONFIRM_DAYS in web/lib/constants.ts.
alter table public.rooms add column confirmed_at timestamptz not null default now();
alter table public.rooms disable trigger rooms_bump;
alter table public.rooms disable trigger rooms_touch;
update public.rooms r set confirmed_at = greatest(r.updated_at, p.last_confirmed_at)
  from public.properties p where p.id = r.property_id;
alter table public.rooms enable trigger rooms_bump;
alter table public.rooms enable trigger rooms_touch;

-- The time always comes from the server, so nobody can set a date in the future.
create function public.touch_unit_confirmed() returns trigger language plpgsql as $$
begin new.confirmed_at = now(); return new; end $$;
create trigger rooms_confirmed before insert or update on public.rooms
  for each row execute function public.touch_unit_confirmed();

create or replace function public.freshness(ts timestamptz) returns text language sql stable as $$
  select case when ts > now() - interval '7 days'  then 'fresh'
              when ts > now() - interval '14 days' then 'aging'
              when ts > now() - interval '60 days' then 'stale'
              else 'expired' end;
$$;

commit;
