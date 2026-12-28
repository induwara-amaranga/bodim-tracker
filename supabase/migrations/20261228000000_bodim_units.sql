-- A housing unit (properties row) holds bodim units (rooms rows): a whole house, a floor, an annex or a room.
-- Run this in the Supabase SQL Editor (or `supabase db push`) BEFORE deploying the app version that uses it.
begin;

create type public.unit_type     as enum ('house', 'floor', 'annex', 'room', 'other');
create type public.sanitary_type as enum ('attached', 'separate', 'shared');

-- Null in the last four means "the owner hasn't said yet" (units added before this migration).
alter table public.rooms
  add column unit_type            public.unit_type not null default 'room',
  add column sanitary             public.sanitary_type,
  add column sanitary_note        text check (char_length(sanitary_note) <= 120),   -- '2 bathrooms, hot water'
  add column food_included        boolean,
  add column water_included       boolean,
  add column electricity_included boolean,
  add column special_notice       text check (char_length(special_notice) <= 500);

-- Whole houses and floors are bigger than one room. A room keeps the old limits.
alter table public.rooms drop constraint rooms_total_beds_check;
alter table public.rooms drop constraint rooms_floor_area_sqft_check;
alter table public.rooms add constraint rooms_total_beds_check
  check (total_beds between 1 and case when unit_type = 'room' then 12 else 60 end);
alter table public.rooms add constraint rooms_floor_area_sqft_check
  check (floor_area_sqft between 30 and case when unit_type = 'room' then 1000 else 20000 end);

-- Fill in what existing listings already say. The triggers are off so this doesn't count as
-- owners confirming their availability (rooms_bump would refresh last_confirmed_at).
alter table public.rooms disable trigger rooms_bump;
alter table public.rooms disable trigger rooms_touch;
update public.rooms set sanitary = 'attached' where attached_bath;
update public.rooms r
   set water_included = (p.water = 'included'), electricity_included = (p.electricity = 'included')
  from public.properties p
 where p.id = r.property_id
   and exists (select 1 from public.property_private pp where pp.property_id = p.id);  -- costs step done
alter table public.rooms enable trigger rooms_bump;
alter table public.rooms enable trigger rooms_touch;

commit;
