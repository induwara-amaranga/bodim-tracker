-- Quick add: a listing needs only the owner's name, phone number, map pin, capacity and boys/girls. The rest can wait.
-- Run this in the Supabase SQL Editor (or `supabase db push`) BEFORE deploying the app version that uses it.
begin;

-- ============ Details that can be filled in later (null = not known yet) ============
alter table public.rooms
  alter column floor_area_sqft drop not null,
  alter column rent_min drop not null,
  alter column rent_max drop not null,
  alter column person_rent_min drop not null,
  alter column person_rent_max drop not null;
-- Either both prices or neither.
alter table public.rooms add constraint rent_both_or_neither check ((rent_min is null) = (rent_max is null));

alter table public.properties
  alter column electricity drop not null, alter column electricity drop default,
  alter column water       drop not null, alter column water       drop default;

-- ============ Drafts without a map pin ============
-- property_private.exact_location holds a placeholder (the campus) until pin_set is true.
-- That placeholder must never become the public location: no pin = no location,
-- and search_listings already leaves out listings without one.
create or replace function public.sync_public_location() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  update properties p
     set location = case when new.pin_set then public_point(new.exact_location, p.show_exact_location) end
   where p.id = new.property_id;
  return new;
end $$;

create or replace function public.resync_on_privacy_change() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.show_exact_location is distinct from old.show_exact_location then
    select case when pp.pin_set then public_point(pp.exact_location, new.show_exact_location) end into new.location
      from property_private pp where pp.property_id = new.id;
  end if;
  return new;
end $$;

update public.properties p set location = null
  from public.property_private pp
 where pp.property_id = p.id and not pp.pin_set and p.location is not null;

commit;
