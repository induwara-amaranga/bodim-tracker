# Bodim Tracker: MVP Implementation Guide

> Working name: **Bodim Tracker**, a student boarding marketplace with live availability
> Goal: ship a working, mobile-first web MVP for the **University of Peradeniya** for **about USD 10–15 in year one** (just the domain), built by one developer in **9 weeks** of part-time work, with **30–50 verified listings** in place before the public launch.
> Stack: the same as Repair Tracker (HomeCare): Next.js 16, Tailwind 4, Supabase, Leaflet, Resend, zod and Vercel. There is no AI in the MVP.

---

## Table of contents

1. [MVP decisions (assumptions)](#1-mvp-decisions-assumptions)
2. [Scope: what is in and out](#2-scope-what-is-in-and-out)
3. [Tech stack](#3-tech-stack)
4. [Cost breakdown](#4-cost-breakdown)
5. [System architecture](#5-system-architecture)
6. [Database design](#6-database-design)
7. [Security: Row Level Security and storage](#7-security-row-level-security-and-storage)
8. [Project structure](#8-project-structure)
9. [Step-by-step build plan](#9-step-by-step-build-plan)
10. [Key feature implementations](#10-key-feature-implementations)
11. [Seeding listings: owner onboarding in the field](#11-seeding-listings-owner-onboarding-in-the-field)
12. [Safety, legal and trust](#12-safety-legal-and-trust)
13. [Testing](#13-testing)
14. [Deployment and operations](#14-deployment-and-operations)
15. [Launch and validation metrics](#15-launch-and-validation-metrics)
16. [After the MVP](#16-after-the-mvp)
17. [Checklist](#17-checklist)

---

## 1. MVP decisions (assumptions)

| Decision | MVP choice | Reason |
|---|---|---|
| Campus | **University of Peradeniya only**, covering Peradeniya town, Kandy Road, Hindagala, Gannoruwa, Murutalawa, Pilimathalawa and Getambe | One area keeps listing collection and verification manageable. The `universities` table lets you add more later without changing the schema |
| Differentiator | **Accurate vacant-bed counts and frequent availability checks**. Listings that aren't confirmed are marked as aging, then hidden | Competitors show "boarding available". You show "2 beds free, confirmed 3 days ago" |
| Contact | WhatsApp click-to-chat, phone call and an optional enquiry form | No booking or payments, and no legal or financial risk |
| Users | **Students** browse with no login. **Owners** log in with an email magic link or Google. **Admin** is you | Phone OTP costs money per SMS. Owners without email are handled through admin-managed listings |
| Owners who won't sign up | An **admin creates and manages the listing on their behalf**, and the owner can claim it later with a claim code | Many boarding owners are older and not online. This is how you reach 50 listings |
| Pricing | Every room **must** have a monthly **price range per person** (for example Rs. 10,000 – 12,000), with an optional note such as "higher price includes meals" | Prices vary with meals, bed position and length of stay. A range is honest and can still be filtered |
| Room details | Every room records **single or shared**, **number of beds** and **floor area (sq ft)**. The boarding's **total capacity** (people) is the sum of its beds | These are the filters students asked for, so the data has to exist for every room |
| Search filters | Price range (min–max), room type (single/shared), free beds needed, max people per room, min floor area, total people in the boarding (min–max), boys/girls/mixed, location (area, distance from campus or from a pin the student drops), facilities, available-by date, minimum rating | Students compare places on exactly these points |
| Ratings and reviews | Logged-in **students** give 1–5 stars (overall, plus optional cleanliness, value, landlord and safety) and a written review. One review per student per boarding. **Each review is moderated before it goes public**, and owners can post one public reply | What seniors say about a place is what students trust most. Moderation keeps out fake and abusive reviews |
| Language | English only | Keeps the MVP small |
| Platform | Responsive web app that can be installed as a PWA | One codebase and no app-store fees |

**Positioning:** "See which boardings near Peradeniya actually have free beds right now."

---

## 2. Scope: what is in and out

### In the MVP

| Module | Features |
|---|---|
| **A. Accounts** | Magic link and Google login. On first login, choose "I'm a student" or "I have a boarding". Profile with name, phone and WhatsApp |
| **B. Owner listing wizard** | Steps: details → contact and costs → location pin → facilities and rules → rooms and beds → photos → submit for review. Saves a draft after every step |
| **C. Admin verification** | Pending queue, review screen, approve or reject with a reason, a **Verified** badge after a phone call and a location check, admin-created listings and claim codes |
| **D. Student search** | Custom filters: **price range** (min–max per month), **room type** (single/shared), **free beds needed**, **max people per room**, **min floor area**, **total people the boarding holds** (min–max), **boys/girls/mixed**, **location** (one or more areas, max distance from campus or from a dropped pin such as your faculty), facilities, available-by date, minimum rating. List and map views. Sort by distance, price, rating or freshness. Filters are kept in the URL so searches can be shared |
| **E. Listing page** | Photo gallery, rooms table (type, beds, free beds, floor area, price range), total capacity, full cost breakdown (rent range, advance, electricity, water, other charges), rating summary and reviews, map, house rules, freshness badge, WhatsApp/call/enquiry buttons, "report this listing" |
| **F. Owner dashboard** | +/− vacant-bed controls per room, price range edits, available/reserved/occupied toggle, "Still accurate" button, enquiry inbox, contact-click stats, reviews with a reply box |
| **G. Freshness engine** | Daily cron, reminder emails with a one-tap confirm link, aging and stale badges, auto-hide after 30 days, and a call list for admin-managed listings |
| **H. Email** | New enquiry → owner. Listing approved or rejected → owner. Freshness reminder → owner. New review published → owner. New listing or review pending → admin |
| **I. Trust and safety** | Listing reports, phone numbers shown only after a tap, an approximate map location for owners who choose it, safety tips for students |
| **J. Ratings and reviews** | Star ratings and written reviews from student accounts, admin moderation, one owner reply per review, owners can flag a review for the admin, average rating and count on cards, listing pages and in search |

### Not in the MVP (later)

- Online payments, booking or reservation holds
- "Verified stay" badges on reviews (needs the owner to confirm the student lived there)
- Roommate matching
- Universities other than Peradeniya
- SMS reminders and native apps
- AI features of any kind

---

## 3. Tech stack

These are the same choices and versions as `repair-tracker/homecare`.

| Layer | Choice | Notes |
|---|---|---|
| Frontend + API | **Next.js 16 (App Router) + TypeScript**, Server Components, Server Actions, Route Handlers, `proxy.ts` | Read `node_modules/next/dist/docs/` before writing code. Next 16 differs from older versions (for example, `params` and `searchParams` are Promises, and `middleware.ts` is now `proxy.ts`) |
| UI | **Tailwind CSS 4** (`@tailwindcss/turbopack`) | Mobile-first |
| Database, auth, files | **Supabase**: Postgres + **PostGIS** + Auth + Storage, using `@supabase/ssr` and `@supabase/supabase-js` | Distance queries, RLS, photo storage |
| Maps | **Leaflet + react-leaflet + OpenStreetMap tiles**, plus "Open in Google Maps" links | No API key needed. Follow the OSM tile policy |
| Email | **Resend** | 3,000 emails a month on the free tier |
| Validation | **zod** | Shared by forms and Server Actions |
| Images | Reuse `lib/compress.ts` from repair tracker (canvas resize to JPEG) | Upload directly from the browser to Supabase Storage |
| Hosting + cron | **Vercel Hobby**, using one daily cron (`vercel.json`) | The cron also keeps the free Supabase project from pausing |
| Analytics | Vercel Analytics, free tier | Page views and the search funnel |
| Source control / CI | GitHub + GitHub Actions | Lint, typecheck, test and weekly DB backup |

`package.json` dependencies, copied from repair tracker without `@anthropic-ai/sdk`:

```json
{
  "dependencies": {
    "@supabase/ssr": "^0.12.7",
    "@supabase/supabase-js": "^2.120.1",
    "leaflet": "^1.9.4",
    "next": "16.5.3",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "react-leaflet": "^5.0.0",
    "resend": "^6.50.0",
    "server-only": "^0.0.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@tailwindcss/turbopack": "4.3.3",
    "@types/leaflet": "^1.9.12",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^10",
    "eslint-config-next": "16.5.3",
    "tailwindcss": "4.3.3",
    "typescript": "^5",
    "vitest": "^3",
    "@playwright/test": "^1"
  }
}
```

---

## 4. Cost breakdown

| Item | Year-1 cost |
|---|---|
| Supabase Free (500 MB DB, 1 GB storage) | USD 0 |
| Vercel Hobby | USD 0 |
| Resend Free | USD 0 |
| OpenStreetMap / Leaflet | USD 0 |
| Domain (`.lk` or `.com`; use `*.vercel.app` until launch) | ~USD 10–15 (`.lk` domains cost more, so check LK Domain Registry prices) |
| Fuel and printing for owner visits | Your own budget |
| **Total** | **~USD 10–15** |

**Storage budget:** photos are compressed to about 200 KB each, with up to 8 per listing. 300 listings × 8 × 200 KB ≈ 480 MB, which fits within the 1 GB free storage.

**When you outgrow the free tiers:**

| Trigger | Upgrade | Cost |
|---|---|---|
| You charge owners (featured listings) or run ads | Vercel Pro, or move to Cloudflare Pages | USD 20/month or free |
| > 1 GB of photos or you need daily backups | Supabase Pro | USD 25/month |
| > 3,000 emails a month | Resend paid | from USD 20/month |
| SMS reminders for owners without email | A local SMS gateway | ~LKR 1–2 per SMS |

---

## 5. System architecture

```
 Student phone / laptop                    Owner phone                   Admin (you)
        │                                       │                              │
        └──────────────── HTTPS ────────────────┴──────────────────────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  Vercel: Next.js 16 app      │
                    │  • Server Components (search,│
                    │    listing pages, dashboards)│
                    │  • Server Actions (writes)   │
                    │  • /api/cron/freshness       │◄── Vercel Cron (daily 02:30 UTC = 08:00 SL)
                    │  • /confirm/[token]          │
                    │  • proxy.ts (session, guard) │
                    └───────┬─────────────┬────────┘
                            │             │
               ┌────────────▼───┐   ┌─────▼──────┐
               │ Supabase       │   │ Resend     │──► owner/admin email
               │ • Postgres +   │   └────────────┘
               │   PostGIS + RLS│
               │ • Auth         │
               │ • Storage      │◄── browser uploads photos directly (RLS on paths)
               └────────────────┘
                            ▲
   Browser ── Leaflet ──► OSM tiles (map display only)
```

**Rules:**
- Reads in Server Components use the **user-scoped** Supabase client, so RLS applies.
- Writes go through **Server Actions** that validate with zod, then use the user-scoped client.
- The **service-role** client (`lib/supabase/admin.ts`) is used only in the cron job, the confirm-token route and email lookups. Never import it in client code.
- Photos go straight from the browser to Storage, so they never pass through Server Actions (which have a 1 MB body limit by default).

---

## 6. Database design

Put the schema in `supabase/migrations/20270101000000_initial_schema.sql`, and the RLS from [section 7](#7-security-row-level-security-and-storage) in a second migration. `can_manage()` is defined in the RLS migration and used by the review functions. PL/pgSQL resolves it when the function runs, not when it's created, so the order of the migrations works.

### 6.1 Entity overview

```
auth.users 1─1 profiles
universities 1─* properties *─1 profiles (owner, nullable for admin-managed)
properties 1─1 property_private      (exact location, phone numbers, claim code)
properties 1─* rooms
properties 1─* property_photos
properties 1─* enquiries *─1 profiles (student)
properties 1─* contact_events
properties 1─* listing_reports
```

**Why `property_private` exists:** phone numbers and the exact location must not be readable by anyone who calls the API with the anon key. They live in a table with no public read policy. The public gets a phone number only through `get_contact()`, which also logs the contact, and gets a location that is either exact or rounded to about 200 m, as the owner chooses.

### 6.2 Schema SQL

```sql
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
```

### 6.3 Triggers and functions

```sql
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
```

### 6.4 Search function

Students search with these custom filters. Each maps to one parameter:

| Filter (UI) | Parameter | Matches when |
|---|---|---|
| Price range (min–max per month) | `p_min_rent`, `p_max_rent` | The room's price range **overlaps** the student's range |
| Single or shared | `p_room_type` | Room type equals it |
| Free beds needed (1, or 2+ when coming with friends) | `p_min_vacant` | Room has at least that many vacant beds |
| Max people in a room | `p_max_room_beds` | Room's `total_beds` ≤ value |
| Min floor area (sq ft) | `p_min_area_sqft` | Room's floor area ≥ value |
| Total people in the boarding (min–max) | `p_min_people`, `p_max_people` | Sum of all room beds in the boarding is in range |
| Boys / girls / mixed | `p_gender` | Gender policy equals it |
| Location: areas | `p_areas` | Boarding's area is one of them |
| Location: distance | `p_max_distance_m` + optional `p_near_lat`/`p_near_lng` | Within that distance of campus, or of the pin the student dropped (e.g. their faculty) |
| Facilities | `p_facilities` | Boarding has all of them |
| Available by | `p_available_by` | Room is available on or before the date |
| Minimum rating | `p_min_rating` | Average rating ≥ value |

Room-level filters must all hold for **the same room**: "a shared room with ≤ 2 beds, ≥ 120 sq ft, under Rs. 12,000" never matches by combining two different rooms.

```sql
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
```

**Distance is a straight line.** Show it as "~1.2 km from campus" and estimate walking time as `distance × 1.3 / 80 m per minute`, labelled as approximate. Real walking routes (OSRM) can come after the MVP.

### 6.5 Seed data (`supabase/seed.sql`)

```sql
insert into public.universities (slug, name, short_name, location) values
  ('peradeniya', 'University of Peradeniya', 'UoP',
   'SRID=4326;POINT(80.5966 7.2549)');   -- check this point in OSM and use the main gate or library
```

After you first sign in, make yourself admin:

```sql
update public.profiles set role = 'admin' where email = '<your email>';
```

---

## 7. Security: Row Level Security and storage

Second migration: `20270101000100_rls.sql`.

```sql
alter table public.profiles         enable row level security;
alter table public.universities     enable row level security;
alter table public.properties       enable row level security;
alter table public.property_private enable row level security;
alter table public.rooms            enable row level security;
alter table public.property_photos  enable row level security;
alter table public.enquiries        enable row level security;
alter table public.contact_events   enable row level security;
alter table public.listing_reports  enable row level security;
alter table public.reviews          enable row level security;

-- Helper: does the current user own (or admin) this property?
create function public.can_manage(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from properties where id = p and owner_id = auth.uid());
$$;

-- profiles: own row (admin sees all); only safe columns are updatable.
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (full_name, phone, whatsapp) on public.profiles to authenticated;

-- universities: public read
create policy universities_read on public.universities for select using (true);

-- properties
create policy properties_read on public.properties for select
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy properties_insert on public.properties for insert to authenticated
  with check (
    public.is_admin()
    or (owner_id = auth.uid()
        and managed_by_admin = false
        and status in ('draft', 'pending')
        and verified_at is null
        and exists (select 1 from profiles where id = auth.uid() and role = 'owner'))
  );
create policy properties_update on public.properties for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());   -- field rules enforced by guard_property()
create policy properties_delete on public.properties for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- private details: owner + admin only. No anon access at all.
create policy private_all on public.property_private for all to authenticated
  using (public.can_manage(property_id)) with check (public.can_manage(property_id));

-- rooms & photos: readable when the parent property is readable; writable by its manager.
create policy rooms_read on public.rooms for select
  using (exists (select 1 from properties p where p.id = property_id));   -- inherits properties RLS
create policy rooms_write on public.rooms for all to authenticated
  using (public.can_manage(property_id)) with check (public.can_manage(property_id));

create policy photos_read on public.property_photos for select
  using (exists (select 1 from properties p where p.id = property_id));
create policy photos_write on public.property_photos for all to authenticated
  using (public.can_manage(property_id)) with check (public.can_manage(property_id));

-- enquiries
create policy enquiries_insert on public.enquiries for insert to authenticated
  with check (student_id = auth.uid()
              and exists (select 1 from properties p where p.id = property_id and p.status = 'approved'));
create policy enquiries_read on public.enquiries for select to authenticated
  using (student_id = auth.uid() or public.can_manage(property_id));
create policy enquiries_update on public.enquiries for update to authenticated
  using (public.can_manage(property_id)) with check (public.can_manage(property_id));

-- contact_events: written only by get_contact(); readable by manager.
create policy contacts_read on public.contact_events for select to authenticated
  using (public.can_manage(property_id));

-- reports: anyone can file, only admin reads/resolves.
create policy reports_insert on public.listing_reports for insert
  with check (reporter_id is null or reporter_id = auth.uid());
create policy reports_admin on public.listing_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reviews: anyone reads approved ones; a student also sees their own pending/rejected ones.
create policy reviews_read on public.reviews for select
  using (status = 'approved' or student_id = auth.uid() or public.is_admin());
-- Only student accounts may review, only approved listings, never their own boarding.
create policy reviews_insert on public.reviews for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and role = 'student')
    and exists (select 1 from properties p
                 where p.id = property_id and p.status = 'approved'
                   and p.owner_id is distinct from auth.uid())
  );
-- Student edits/deletes their own; guard_review() limits which fields change.
create policy reviews_update on public.reviews for update to authenticated
  using (student_id = auth.uid() or public.is_admin())
  with check (student_id = auth.uid() or public.is_admin());
create policy reviews_delete on public.reviews for delete to authenticated
  using (student_id = auth.uid() or public.is_admin());
-- Owner replies and flags go through reply_to_review() / flag_review().
```

### 7.1 Storage

Create a **public** bucket `property-photos`, with a 1 MB file limit and the `image/jpeg` and `image/webp` types allowed. Public read is fine because photos are meant to be seen. Writes are restricted by path:

```sql
create policy "upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-photos'
              and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'property-photos'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
```

### 7.2 Security checklist

- The service-role key is only in server env vars, and `lib/supabase/admin.ts` imports `server-only`.
- Every Server Action re-validates its input with zod. Never trust hidden form fields for `owner_id`; set it from `auth.getUser()`.
- Rate limits: no more than 5 enquiries an hour and 3 reviews a day per student, checked in the action. The database allows only one review per student per boarding. `get_contact` is open, so watch `contact_events` for abuse.
- Strip EXIF data from photos. Re-encoding through canvas in `compressImage` already removes GPS tags, which matters for privacy.
- Test RLS from the anon role as well as the dashboard. See [section 13](#13-testing).

---

## 8. Project structure

```
bodim-tracker/
├─ MVP_IMPLEMENTATION_GUIDE.md
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/
│  │  ├─ 20270101000000_initial_schema.sql
│  │  └─ 20270101000100_rls.sql
│  ├─ seed.sql
│  └─ tests/                      # pgTAP RLS tests
└─ web/                           # Next.js app (like repair-tracker/homecare)
   ├─ AGENTS.md
   ├─ proxy.ts                    # session refresh + route guard
   ├─ vercel.json                 # daily cron
   ├─ app/
   │  ├─ layout.tsx  globals.css  manifest.ts  sitemap.ts  robots.ts
   │  ├─ page.tsx                       # landing + quick search
   │  ├─ search/page.tsx                # filters, list/map
   │  ├─ listing/[id]/page.tsx          # public listing
   │  ├─ login/page.tsx
   │  ├─ auth/callback/route.ts  auth/signout/route.ts
   │  ├─ welcome/page.tsx               # student vs owner choice
   │  ├─ confirm/[token]/page.tsx       # one-tap "still accurate"
   │  ├─ safety/page.tsx  terms/page.tsx  privacy/page.tsx
   │  ├─ (app)/
   │  │  ├─ owner/page.tsx                    # dashboard
   │  │  ├─ owner/claim/page.tsx
   │  │  ├─ owner/listings/new/page.tsx
   │  │  ├─ owner/listings/[id]/edit/[step]/page.tsx
   │  │  ├─ owner/enquiries/page.tsx
   │  │  ├─ owner/reviews/page.tsx            # read + reply + flag
   │  │  ├─ me/enquiries/page.tsx             # student's sent enquiries
   │  │  ├─ me/reviews/page.tsx               # student's reviews and their status
   │  │  └─ admin/
   │  │     ├─ page.tsx                       # queue + stats
   │  │     ├─ listings/[id]/page.tsx         # review / verify
   │  │     ├─ listings/new/page.tsx          # create on behalf
   │  │     ├─ stale/page.tsx                 # call list
   │  │     ├─ reviews/page.tsx               # moderation queue + flagged reviews
   │  │     └─ reports/page.tsx
   │  └─ api/cron/freshness/route.ts
   ├─ components/
   │  ├─ map/SearchMap.tsx  map/PinPicker.tsx  map/ListingMap.tsx
   │  ├─ FilterBar.tsx  ListingCard.tsx  PhotoUploader.tsx  PhotoGallery.tsx
   │  ├─ RoomsTable.tsx  CostBreakdown.tsx  FreshnessBadge.tsx  ContactButtons.tsx
   │  ├─ VacancyStepper.tsx  StatusPill.tsx  WizardNav.tsx  RoomSizeInput.tsx
   │  ├─ filters/FilterSheet.tsx  RangeInput.tsx  AreaPicker.tsx  NearPinPicker.tsx  ActiveFilterChips.tsx
   │  └─ reviews/StarInput.tsx  Stars.tsx  RatingSummary.tsx  ReviewForm.tsx  ReviewList.tsx
   └─ lib/
      ├─ supabase/{server,client,admin}.ts   # copy from repair tracker
      ├─ actions/{owner,admin,student,auth,reviews}.ts
      ├─ schemas.ts         # zod
      ├─ facilities.ts      # keys + labels + icons
      ├─ areas.ts           # AREAS list shared by the wizard and the location filter
      ├─ freshness.ts       # same buckets as SQL
      ├─ token.ts           # HMAC confirm tokens
      ├─ email.ts           # Resend + templates
      ├─ format.ts          # LKR, distance, relative dates
      └─ compress.ts        # copy from repair tracker
```

---

## 9. Step-by-step build plan

Allow about 10–15 hours a week. Owner onboarding ([section 11](#11-seeding-listings-owner-onboarding-in-the-field)) runs **in parallel from week 1**.

### Week 0: Validate (before you write code, 3–5 days)

- [ ] Talk to 15 students (freshers and seniors) about how they found their boarding, what went wrong, and what they'd filter on.
- [ ] Talk to 10 owners: do they have vacancies, how do they advertise now, would they update a website, and do they use WhatsApp and email?
- [ ] Look at RoomaLK, Thanak.lk, Bodimkarayo.lk, ezboarding.lk, CampusBodima and studaccommodation.pdn.ac.lk for Peradeniya. Note how many listings they have and **how stale they are**.
- [ ] Decide on the name and domain, and write a one-line pitch for owners.

**Exit:** at least 10 owners say "yes, list me", and students confirm that stale listings are their main complaint.

### Week 1: Foundation

- [ ] `npx create-next-app@latest web` (TypeScript, Tailwind, App Router). Copy `AGENTS.md`, `proxy.ts`, `lib/supabase/*` and `lib/compress.ts` from repair tracker.
- [ ] Create a Supabase project in the Singapore region (`ap-southeast-1`, the closest to Sri Lanka). Enable PostGIS.
- [ ] Write the migrations from sections 6 and 7, then `supabase db push`. Run the seed.
- [ ] Auth: email magic link + Google provider. Add the redirect URLs for localhost and Vercel.
- [ ] Add `/login`, `/auth/callback`, `/auth/signout` and `/welcome` (role choice → `become_owner()`).
- [ ] Deploy to Vercel on day 1 and set the env vars ([section 14](#14-deployment-and-operations)).
- [ ] Set up GitHub Actions for lint + typecheck.

**Exit:** you can sign in on the deployed URL, choose "owner", and your profile shows `role = owner`.

### Week 2: Owner listing wizard

- [ ] `lib/schemas.ts`: a zod schema for each wizard step.
- [ ] Step 1, details: title, area (dropdown), description, gender policy.
- [ ] Step 2, contact and costs: contact name, phone and WhatsApp (normalised to `+94…`), advance, electricity and water policy with notes, other charges. This step creates the `property_private` row.
- [ ] Step 3, location: `PinPicker` (draggable marker, "Use my current location", centred on campus), address hint, "show exact location" toggle → updates `property_private.exact_location`.
- [ ] Step 4, facilities and rules: facility checkboxes and house rules.
- [ ] Step 5, rooms (all fields required unless marked): add, edit and remove rooms with **single or shared**, **number of beds** (single = 1), vacant beds, **floor area in sq ft** (`RoomSizeInput` lets the owner type length × width in feet and works out the area), **monthly price range per person** (min and max; a "fixed price" checkbox copies min into max), optional price note, attached bath and available-from date. Show the boarding's total capacity (sum of beds) live as rooms are added.
- [ ] Step 6, photos: `PhotoUploader` (compress → upload to Storage → insert row; reorder; delete). Allow 1–8 photos.
- [ ] Step 7, check and submit: checklist (≥1 room with price range and floor area, ≥3 photos, location set) → `status = pending` → email to admin.
- [ ] Each step saves straight away (`draft`), and the owner can leave and resume.

**Exit:** an owner can create a full listing on a phone over mobile data in under 10 minutes.

### Week 3: Admin

- [ ] `/admin`: counts (pending listings, approved, stale, open reports, and from week 7 pending reviews) and the pending queue.
- [ ] `/admin/listings/[id]`: shows everything, including private fields, the exact location on the map and a "Call owner" link. Actions: **Approve**, **Approve + Verified** (with a verified note), **Reject** (reason required), **Suspend**.
- [ ] Approving sets `last_confirmed_at = now()` and emails the owner.
- [ ] `/admin/listings/new`: the same wizard with `owner_id = null` and `managed_by_admin = true`, generating a claim code (e.g. `PDN-7K3Q`).
- [ ] `/owner/claim`: enter a code → `claim_property()`.

**Exit:** nothing is public without admin approval, and you can enter a listing for an owner during a visit.

### Week 4: Student search

- [ ] `/search`: a Server Component that parses `searchParams` with zod and calls `search_listings` via `rpc`.
- [ ] `FilterSheet` (client; a bottom sheet on mobile, a sidebar on desktop) with every custom filter, grouped:
  - **Price:** min and max per month (`RangeInput`, steps of Rs. 500)
  - **Room:** single/shared, free beds needed (1–4+), max people per room (1, 2, 3, 4+), min floor area (any / 100 / 150 / 200 sq ft)
  - **Boarding:** boys/girls/mixed, total people in the boarding (min–max, e.g. "small: up to 6"), facilities, available by, minimum rating (any / 3★+ / 4★+)
  - **Location:** `AreaPicker` (multi-select: Peradeniya town, Kandy Road, Hindagala, Gannoruwa, Murutalawa, Pilimathalawa, Getambe), max distance (500 m / 1 km / 2 km / 5 km), measured from campus by default or from a pin the student drops with `NearPinPicker` (e.g. their faculty)
  - **Sort:** distance, price, rating, freshness
- [ ] Every filter writes to the URL (`router.replace`), so a search can be bookmarked and shared in a WhatsApp group. `ActiveFilterChips` shows what's on, each with ×, plus "Clear all".
- [ ] `ListingCard`: cover photo, title, area, price range "Rs. 10,000 – 12,000 / month", "3 beds free", room types and sizes ("Shared · 120–160 sq ft"), "Up to 8 people", ★ 4.3 (12) or "No reviews yet", distance, freshness badge, verified badge.
- [ ] List/map toggle: `SearchMap` with markers and a popup card. Load it with `dynamic(..., { ssr: false })`.
- [ ] Pagination: "Load more" (offset).
- [ ] Empty state: "No match. Try widening the distance or rent."
- [ ] Landing page `/`: hero with a quick search (gender + max rent) → `/search`.

**Exit:** every filter, alone and combined, returns correct results on 20 test listings (room filters must match within one room), and search loads in under 2 s on 4G.

### Week 5: Listing page and contact

- [ ] `/listing/[id]`: gallery, title, badges, `RoomsTable` (type, beds, free beds, floor area, price range and note per room), total capacity, `CostBreakdown` ("Moving-in cost: first month + advance = Rs. X"), facilities, house rules, map with an "Open in Google Maps" link, and "Updated N days ago".
- [ ] `ContactButtons`: tapping **WhatsApp** or **Call** calls `get_contact` and opens `wa.me/94…?text=<prefilled>` or `tel:`.
- [ ] Enquiry form (requires login) → insert → email to the owner, or to the admin if the listing is admin-managed.
- [ ] "Report this listing" modal.
- [ ] `/me/enquiries` for students.
- [ ] `generateMetadata` with an OG image (cover photo).

**Exit:** a student gets from search to WhatsApp in 3 taps, and the contact event is logged.

### Week 6: Owner dashboard and freshness

- [ ] `/owner`: list of listings with status, a freshness badge, contact clicks in the last 7 and 30 days, and new enquiries.
- [ ] `VacancyStepper` per room (− / +), a status pill (available/reserved/occupied) and a big **"Everything is still accurate"** button. Each is a one-tap Server Action.
- [ ] `/owner/enquiries`: mark as replied or closed.
- [ ] `lib/token.ts` HMAC tokens, the `/confirm/[token]` page and its POST action.
- [ ] `/api/cron/freshness` plus `vercel.json`.
- [ ] `/admin/stale`: admin-managed listings that need a phone call.

**Exit:** the owner can update availability in under 30 seconds, the cron sends reminders, and expired listings disappear from search.

### Week 7: Ratings and reviews

- [ ] `reviews` table, triggers, RPCs and RLS migrated (sections 6 and 7), with the pgTAP tests from section 13.
- [ ] `ReviewForm` on the listing page (student accounts only): overall stars (required), four optional sub-ratings, review text, stay period and "post anonymously". Signed-out visitors see "Sign in as a student to review".
- [ ] `RatingSummary` (average, count, sub-rating bars) and `ReviewList` (newest first, owner reply under each review, "show all").
- [ ] `/me/reviews`: the student's reviews with status (pending, published, or not published plus the reason), edit and delete.
- [ ] `/admin/reviews`: pending and flagged queue with approve or reject plus a reason, and signals that help spot fakes (account age, whether this student contacted or enquired about the boarding, other reviews by the same account).
- [ ] `/owner/reviews` plus a dashboard badge: reply (one public reply, editable) and "Ask admin to check this review".
- [ ] Emails: new review pending → admin, review published → owner.
- [ ] Rating on search cards, the minimum-rating filter and sort by rating.

**Exit:** a student can post a review in under 2 minutes, it appears only after approval, the card rating updates, and the owner can reply.

### Week 8: Polish

- [ ] PWA: `app/manifest.ts` and icons.
- [ ] `sitemap.ts` (approved listings), `robots.ts`, and pages for safety tips, terms and privacy.
- [ ] Loading skeletons, error boundaries and a `not-found` page.
- [ ] Vercel Analytics, with custom events: `search`, `open_listing`, `contact_whatsapp` and `contact_call`.
- [ ] Testing on low-end Android phones and on slow 3G (throttled in DevTools).
- [ ] Tests from [section 13](#13-testing) run in CI, plus the weekly DB backup Action.

**Exit:** Lighthouse mobile scores ≥ 85 for performance and ≥ 95 for accessibility.

### Week 9: Seed and soft launch

- [ ] 30–50 approved listings, at least 50% of them verified ([section 11](#11-seeding-listings-owner-onboarding-in-the-field)).
- [ ] A closed beta with 20–30 students from different faculties. Watch 5 of them use it in person.
- [ ] Fix the top 10 issues.
- [ ] Public launch ([section 15](#15-launch-and-validation-metrics)), timed **before a new intake arrives**.

---

## 10. Key feature implementations

> Next.js 16 note: check every API against `node_modules/next/dist/docs/` as `AGENTS.md` says. The snippets below follow the patterns already used in repair tracker.

### 10.1 Supabase clients and proxy

Copy these three files from `repair-tracker/homecare/lib/supabase/` unchanged:
- `server.ts`: `supabaseServer()`, user-scoped, with cookies and `io()`
- `client.ts`: browser client
- `admin.ts`: `supabaseAdmin()`, service role, `server-only`

`proxy.ts` is the same as in repair tracker, with a different protected list and a role check left to the pages:

```ts
const PROTECTED = ["/owner", "/admin", "/me", "/welcome"];
// after sign-in, redirect /login -> "/welcome" (which forwards owners to /owner, students to /search)
```

Role guard helper, used at the top of owner and admin pages and actions:

```ts
// lib/auth.ts
import "server-only";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export async function requireRole(...roles: ("student" | "owner" | "admin")[]) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile || !roles.includes(profile.role)) redirect("/");
  return { supabase, user, profile };
}
```

### 10.2 Auth and the role choice

- `/login`: an email field that calls `signInWithOtp({ email, options: { emailRedirectTo: SITE_URL + "/auth/callback?next=/welcome" } })`, and a "Continue with Google" button that calls `signInWithOAuth`.
- `/auth/callback/route.ts`: `exchangeCodeForSession(code)`, then redirect to `next`. This is the same as repair tracker.
- `/welcome`: if the role is `owner` or `admin`, redirect to `/owner` or `/admin`. Otherwise show two cards:
  - **"I'm looking for a boarding"** → `/search`
  - **"I have a boarding to list"** → a Server Action that calls `supabase.rpc("become_owner")`, then redirects to `/owner/listings/new`
  - A link: "Have a claim code?" → `/owner/claim`

**Supabase Auth email:** the default sender is heavily rate-limited. Before launch, set up **custom SMTP using Resend** in Supabase → Auth → SMTP so magic links are delivered reliably.

### 10.3 zod schemas (excerpt)

```ts
// lib/schemas.ts
import { z } from "zod";
import { FACILITY_KEYS } from "./facilities";

export const AREAS = ["Peradeniya town", "Kandy Road", "Hindagala", "Gannoruwa", "Murutalawa",
                      "Pilimathalawa", "Getambe", "Other"] as const;   // move to lib/areas.ts

export const phoneLK = z.string().trim()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .transform((s) => (s.startsWith("0") ? "+94" + s.slice(1) : s.startsWith("94") ? "+" + s : s))
  .pipe(z.string().regex(/^\+94\d{9}$/, "Enter a Sri Lankan number, e.g. 0771234567"));

export const detailsStep = z.object({
  title: z.string().trim().min(5).max(80),
  area: z.enum(AREAS),
  description: z.string().trim().max(2000).optional(),
  gender_policy: z.enum(["male", "female", "mixed"]),
});

export const locationStep = z.object({
  lat: z.coerce.number().min(7.15).max(7.35),   // bounding box around Peradeniya
  lng: z.coerce.number().min(80.50).max(80.70),
  address_hint: z.string().trim().max(120).optional(),
  show_exact_location: z.coerce.boolean(),
});

export const costsStep = z.object({
  advance_amount: z.coerce.number().int().min(0).max(1_000_000),
  electricity: z.enum(["included", "separate", "fixed"]),
  electricity_note: z.string().max(120).optional(),
  water: z.enum(["included", "separate", "fixed"]),
  water_note: z.string().max(120).optional(),
  other_charges: z.string().max(300).optional(),
  contact_name: z.string().trim().min(2).max(60),
  phone: phoneLK,
  whatsapp: phoneLK.optional().or(z.literal("")),
});

export const roomSchema = z.object({
  label: z.string().trim().min(1).max(40),
  room_type: z.enum(["single", "shared"]),
  total_beds: z.coerce.number().int().min(1).max(12),
  vacant_beds: z.coerce.number().int().min(0),
  floor_area_sqft: z.coerce.number().int().min(30, "Enter the room size in square feet").max(1000),
  rent_min: z.coerce.number().int().min(1000, "Enter the monthly price").max(200000),
  rent_max: z.coerce.number().int().min(1000).max(200000),
  rent_note: z.string().trim().max(120).optional(),
  attached_bath: z.coerce.boolean(),
  available_from: z.coerce.date(),
})
  .refine((r) => r.vacant_beds <= r.total_beds, { path: ["vacant_beds"], message: "More vacant beds than total" })
  .refine((r) => r.room_type === "shared" || r.total_beds === 1, { path: ["total_beds"], message: "A single room has 1 bed" })
  .refine((r) => r.rent_max >= r.rent_min, { path: ["rent_max"], message: "Maximum must be at least the minimum" });

export const facilitiesStep = z.object({
  facilities: z.array(z.enum(FACILITY_KEYS)).default([]),
  house_rules: z.string().max(1500).optional(),
});

const many = z.union([z.string(), z.array(z.string())]).optional()
  .transform((v) => (v ? [v].flat() : []));
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max).optional();

// Every custom search filter, read from the URL (?min_rent=8000&max_rent=15000&room_type=shared...)
export const searchParamsSchema = z.object({
  min_rent: int(0, 200000),                          // price range per person / month
  max_rent: int(0, 200000),
  room_type: z.enum(["single", "shared"]).optional(),
  beds: z.coerce.number().int().min(1).max(6).default(1),  // free beds needed
  room_beds: int(1, 12),                             // max people sharing a room
  size_min: int(30, 1000),                           // min floor area, sq ft
  people_min: int(1, 200),                           // total people the boarding holds
  people_max: int(1, 200),
  gender: z.enum(["male", "female", "mixed"]).optional(),
  areas: many.transform((xs) => xs.filter((x) => (AREAS as readonly string[]).includes(x))),
  near: z.string().regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/).optional(),  // "lat,lng" from a dropped pin
  dist: int(100, 20000),                             // metres
  f: many.transform((xs) => xs.filter((x) => FACILITY_KEYS.includes(x as never))),
  by: z.string().date().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  sort: z.enum(["distance", "price", "rating", "fresh"]).default("distance"),
  page: z.coerce.number().int().min(1).default(1),
  view: z.enum(["list", "map"]).default("list"),
})
  .refine((q) => !q.min_rent || !q.max_rent || q.min_rent <= q.max_rent, { path: ["max_rent"] })
  .refine((q) => !q.people_min || !q.people_max || q.people_min <= q.people_max, { path: ["people_max"] });
```

```ts
// lib/facilities.ts
export const FACILITIES = {
  wifi:          "Wi-Fi",
  attached_bath: "Attached bathroom",
  meals:         "Meals provided",
  kitchen:       "Kitchen access",
  parking:       "Bike/vehicle parking",
  laundry:       "Washing machine",
  study_table:   "Study table",
  fan:           "Fan",
  water_24h:     "24h water",
  cctv:          "CCTV / security",
} as const;
export type FacilityKey = keyof typeof FACILITIES;
export const FACILITY_KEYS = Object.keys(FACILITIES) as [FacilityKey, ...FacilityKey[]];
```

### 10.4 Listing wizard: Server Actions

```ts
// lib/actions/owner.ts
"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "../auth";
import { detailsStep, locationStep, costsStep, roomSchema } from "../schemas";

const PDN_ID = process.env.UNIVERSITY_ID!; // seeded Peradeniya id

export async function saveDetails(propertyId: string | null, _: unknown, fd: FormData) {
  const { supabase, user, profile } = await requireRole("owner", "admin");
  const parsed = detailsStep.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };

  if (!propertyId) {
    const isAdmin = profile.role === "admin";
    const { data, error } = await supabase.from("properties").insert({
      ...parsed.data,
      university_id: PDN_ID,
      owner_id: isAdmin ? null : user.id,
      managed_by_admin: isAdmin,
    }).select("id").single();
    if (error) return { message: error.message };
    propertyId = data.id;
  } else {
    const { error } = await supabase.from("properties").update(parsed.data).eq("id", propertyId);
    if (error) return { message: error.message };
  }
  redirect(`/owner/listings/${propertyId}/edit/costs`);
}

export async function saveLocation(propertyId: string, _: unknown, fd: FormData) {
  const { supabase } = await requireRole("owner", "admin");
  const p = locationStep.safeParse(Object.fromEntries(fd));
  if (!p.success) return { errors: p.error.flatten().fieldErrors };
  const point = `SRID=4326;POINT(${p.data.lng} ${p.data.lat})`;

  await supabase.from("properties")
    .update({ address_hint: p.data.address_hint, show_exact_location: p.data.show_exact_location })
    .eq("id", propertyId);
  // property_private was created in step 2 (contact and costs); here we only set the pin.
  const { error } = await supabase.from("property_private")
    .update({ exact_location: point, pin_set: true }).eq("property_id", propertyId);
  if (error) return { message: error.message };
  redirect(`/owner/listings/${propertyId}/edit/facilities`);
}
```

> Step 2 (`saveCosts`) upserts `property_private` with the contact fields. Because `exact_location` is `not null`, that first insert uses the campus point as a temporary pin (`pin_set = false`), and step 3 replaces it and sets `pin_set = true`. `submitForReview` refuses to submit until `pin_set` is true.

`submitForReview(propertyId)` checks completeness on the server before changing the status:

```ts
export async function submitForReview(propertyId: string) {
  const { supabase } = await requireRole("owner", "admin");
  const [{ count: rooms }, { count: photos }, { data: priv }] = await Promise.all([
    supabase.from("rooms").select("id", { count: "exact", head: true }).eq("property_id", propertyId),
    supabase.from("property_photos").select("id", { count: "exact", head: true }).eq("property_id", propertyId),
    supabase.from("property_private").select("pin_set").eq("property_id", propertyId).single(),
  ]);
  const missing = [
    !rooms && "at least one room",
    (photos ?? 0) < 3 && "at least 3 photos",
    !priv && "contact details",
    priv && !priv.pin_set && "the map pin",
  ].filter(Boolean);
  if (missing.length) return { message: `Please add: ${missing.join(", ")}` };

  const { error } = await supabase.from("properties").update({ status: "pending" }).eq("id", propertyId);
  if (error) return { message: error.message };
  await notifyAdminNewListing(propertyId);       // lib/email.ts
  revalidatePath("/owner");
  redirect("/owner?submitted=1");
}
```

### 10.5 Pin picker (Leaflet)

```tsx
// components/map/PinPicker.tsx
"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import { useState } from "react";

const icon = L.icon({ iconUrl: "/marker.svg", iconSize: [32, 40], iconAnchor: [16, 40] });
const CAMPUS: [number, number] = [7.2549, 80.5966];

function ClickToMove({ onMove }: { onMove: (p: [number, number]) => void }) {
  useMapEvents({ click: (e) => onMove([e.latlng.lat, e.latlng.lng]) });
  return null;
}

export default function PinPicker({ initial }: { initial?: [number, number] }) {
  const [pos, setPos] = useState<[number, number]>(initial ?? CAMPUS);
  const useGps = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => setPos([g.coords.latitude, g.coords.longitude]),
      () => alert("Couldn't get your location. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10000 });

  return (
    <div className="space-y-2">
      <button type="button" onClick={useGps} className="btn-secondary w-full">
        📍 I'm at the boarding now: use my location
      </button>
      <MapContainer center={pos} zoom={16} className="h-72 w-full rounded-xl">
        <TileLayer attribution="&copy; OpenStreetMap contributors"
                   url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={pos} icon={icon} draggable
                eventHandlers={{ dragend: (e) => { const ll = e.target.getLatLng(); setPos([ll.lat, ll.lng]); } }} />
        <ClickToMove onMove={setPos} />
      </MapContainer>
      <input type="hidden" name="lat" value={pos[0]} />
      <input type="hidden" name="lng" value={pos[1]} />
    </div>
  );
}
```

Load Leaflet components from a client wrapper with `dynamic(() => import("./PinPicker"), { ssr: false })`, because Leaflet needs `window`.

### 10.6 Photo uploader (direct to Storage)

```tsx
// components/PhotoUploader.tsx (core logic)
"use client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { compressImage } from "@/lib/compress";
import { addPhotoRow } from "@/lib/actions/owner"; // server action: insert property_photos row

async function upload(files: FileList, propertyId: string, userId: string, startOrder: number) {
  const supabase = supabaseBrowser();
  for (const [i, file] of Array.from(files).entries()) {
    const small = await compressImage(file, 1280);          // ~150–250 KB JPEG, EXIF stripped
    const path = `${userId}/${propertyId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("property-photos")
      .upload(path, small, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
    await addPhotoRow(propertyId, path, startOrder + i);
  }
}
```

- Enforce a maximum of 8 photos in the UI and in `addPhotoRow`, which counts existing rows first.
- For reordering, use up/down buttons rather than drag-and-drop. They work better on phones.
- Deleting removes the Storage object first, then the row.
- Display: `supabase.storage.from("property-photos").getPublicUrl(path).data.publicUrl`, shown in a plain `<img loading="lazy">`. The files are already small, and this avoids Vercel image-optimisation quotas.

### 10.7 Admin verification

```ts
// lib/actions/admin.ts
"use server";
export async function reviewListing(id: string, _: unknown, fd: FormData) {
  const { supabase } = await requireRole("admin");
  const decision = fd.get("decision") as "approve" | "approve_verified" | "reject" | "suspend";
  const reason = String(fd.get("reason") ?? "").trim();
  const note = String(fd.get("verified_note") ?? "").trim();

  const patch =
    decision === "reject"  ? { status: "rejected", rejection_reason: reason || "See email" } :
    decision === "suspend" ? { status: "suspended", rejection_reason: reason } :
    { status: "approved", rejection_reason: null, last_confirmed_at: new Date().toISOString(),
      ...(decision === "approve_verified" ? { verified_at: new Date().toISOString(), verified_note: note } : {}) };

  const { error } = await supabase.from("properties").update(patch).eq("id", id);
  if (error) return { message: error.message };
  await notifyOwnerDecision(id, decision, reason);
  revalidatePath("/admin");
}

export function newClaimCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return "PDN-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
```

**What "Verified" means.** Write this down and show it on the site: *"Verified: our team spoke to the owner by phone and confirmed the location in person or with a live GPS pin on <date>."* Never imply more than you actually checked.

### 10.8 Search page

```tsx
// app/search/page.tsx
import { supabaseServer } from "@/lib/supabase/server";
import { searchParamsSchema } from "@/lib/schemas";

const PAGE = 20;

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const parsed = searchParamsSchema.safeParse(await searchParams);
  const q = parsed.success ? parsed.data : searchParamsSchema.parse({});   // bad URL → default search
  const supabase = await supabaseServer();
  const [nearLat, nearLng] = q.near ? q.near.split(",").map(Number) : [null, null];
  const { data: rows, error } = await supabase.rpc("search_listings", {
    p_university: process.env.UNIVERSITY_ID!,
    p_min_rent: q.min_rent ?? null,
    p_max_rent: q.max_rent ?? null,
    p_room_type: q.room_type ?? null,
    p_min_vacant: q.beds,
    p_max_room_beds: q.room_beds ?? null,
    p_min_area_sqft: q.size_min ?? null,
    p_min_people: q.people_min ?? null,
    p_max_people: q.people_max ?? null,
    p_gender: q.gender ?? null,
    p_areas: q.areas.length ? q.areas : null,
    p_near_lat: nearLat,
    p_near_lng: nearLng,
    p_max_distance_m: q.dist ?? null,
    p_facilities: q.f,
    p_available_by: q.by ?? null,
    p_min_rating: q.rating ?? null,
    p_sort: q.sort,
    p_limit: PAGE * q.page,          // "load more" = bigger limit; simple and cache-friendly
    p_offset: 0,
  });
  if (error) throw error;
  const total = rows?.[0]?.total_count ?? 0;

  return (
    <main className="mx-auto max-w-5xl p-4">
      <FilterBar initial={q} total={total} />
      {q.view === "map" ? <SearchMapClient rows={rows ?? []} /> : <ListingGrid rows={rows ?? []} />}
      {rows && rows.length < total && <LoadMore page={q.page} />}
    </main>
  );
}
```

UI rules:
- Show the **total count** ("23 boardings with free beds").
- Show the price **range** ("Rs. 10,000 – 12,000 / month"), never a single "from" price.
- Show room facts on the card: "Shared · 2 beds · 140 sq ft", or "Shared · 120–160 sq ft" when several rooms match, plus "Up to 8 people" for the whole boarding.
- Show ★ 4.3 (12) when there are reviews, and "No reviews yet" otherwise. Always show the count, so a rating from 1–2 reviews doesn't look settled.
- When nothing matches, suggest which filter to loosen. Run the same search without each filter in turn and show the one that brings back the most results ("Remove 'min 150 sq ft' to see 7 more").
- On each card, show the beds count prominently ("**2 beds free**"). That is the product.
- Gender chips are labelled **Boys / Girls / Mixed / Any**, which is the wording students use.

### 10.9 Listing page and contact buttons

```tsx
// components/ContactButtons.tsx
"use client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { track } from "@vercel/analytics";

export function ContactButtons({ id, title }: { id: string; title: string }) {
  async function open(kind: "whatsapp" | "call") {
    const { data } = await supabaseBrowser().rpc("get_contact", { p_property: id, p_kind: kind });
    const c = data?.[0];
    if (!c) return alert("This listing is no longer available.");
    track(`contact_${kind}`, { id });
    const msg = encodeURIComponent(
      `Hi ${c.contact_name}, I saw "${title}" on Bodim Tracker. Is a bed still available?`);
    window.location.href = kind === "whatsapp"
      ? `https://wa.me/${c.whatsapp.replace("+", "")}?text=${msg}`
      : `tel:${c.phone}`;
  }
  return (
    <div className="sticky bottom-0 grid grid-cols-2 gap-2 bg-white p-3 shadow-lg md:static md:shadow-none">
      <button onClick={() => open("whatsapp")} className="btn-primary">WhatsApp</button>
      <button onClick={() => open("call")} className="btn-secondary">Call</button>
    </div>
  );
}
```

`CostBreakdown` must always show:

| Line | Example |
|---|---|
| Rent per person | Rs. 10,000 – 12,000 / month (per room in the rooms table, with the owner's note, such as "Rs. 12,000 with meals") |
| Advance | Rs. 24,000 (2 months) |
| Electricity | Separate: shared meter |
| Water | Included |
| Other | Rs. 500 / month for garbage |
| **To move in** | **Rs. 34,000 – 36,000** (first month + advance, from the cheapest to the dearest room) |

`RoomsTable` columns: Room · Single/Shared · Beds · Free · Size (sq ft) · Price range / month · Note. Above it: "This boarding holds up to 8 people in 3 rooms."

The listing page should return `notFound()` when RLS hides the row (unapproved, or not yours).

### 10.10 Enquiries and email

```ts
// lib/email.ts
import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.EMAIL_FROM!;            // "Bodim Tracker <noreply@yourdomain.lk>"
const SITE = process.env.NEXT_PUBLIC_SITE_URL!;

async function ownerEmail(propertyId: string) {
  const db = supabaseAdmin();
  const { data } = await db.from("properties")
    .select("title, managed_by_admin, owner:profiles!properties_owner_id_fkey(email, full_name)")
    .eq("id", propertyId).single();
  const to = data?.managed_by_admin || !data?.owner?.email ? process.env.ADMIN_EMAIL! : data.owner.email;
  return { to, title: data?.title ?? "your boarding" };
}

export async function notifyNewEnquiry(propertyId: string, message: string, studentPhone?: string) {
  const { to, title } = await ownerEmail(propertyId);
  await resend.emails.send({
    from: FROM, to,
    subject: `New enquiry for ${title}`,
    text: `A student asked:\n\n"${message}"\n\n${studentPhone ? `Phone: ${studentPhone}\n` : ""}` +
          `Reply and update your vacancies: ${SITE}/owner/enquiries`,
  });
}
```

Send plain-text emails with one clear link. They are easier for older owners and less likely to land in spam. Emails you need:

| Email | Trigger |
|---|---|
| New listing pending | `submitForReview` → admin |
| Approved / rejected | `reviewListing` → owner |
| New enquiry | `sendEnquiry` → owner, or admin if admin-managed |
| Is your boarding still available? | Cron, 7 days after the last confirmation |
| Your listing is hidden | Cron, at 30 days |
| New review to moderate | `submitReview` → admin |
| New review on your boarding | Admin approves a review → owner, with a link to reply |

**Resend domain:** until you verify a domain, Resend sends only to your own address. Verify the domain (SPF and DKIM) during week 1.

### 10.11 Owner quick updates

```ts
// lib/actions/owner.ts
export async function changeVacancy(roomId: string, delta: 1 | -1) {
  const { supabase } = await requireRole("owner", "admin");
  const { data: r } = await supabase.from("rooms").select("vacant_beds,total_beds").eq("id", roomId).single();
  if (!r) return;
  const vacant = Math.min(r.total_beds, Math.max(0, r.vacant_beds + delta));
  await supabase.from("rooms").update({
    vacant_beds: vacant,
    status: vacant === 0 ? "occupied" : "available",
  }).eq("id", roomId);                    // trigger bumps last_confirmed_at
  revalidatePath("/owner");
}

export async function updateRoomPrice(roomId: string, rentMin: number, rentMax: number, note?: string) {
  const { supabase } = await requireRole("owner", "admin");
  const ok = z.object({ rentMin: z.number().int().min(1000).max(200000), rentMax: z.number().int().max(200000) })
    .refine((v) => v.rentMax >= v.rentMin).safeParse({ rentMin, rentMax }).success;
  if (!ok) return { message: "Check the price range" };
  await supabase.from("rooms")
    .update({ rent_min: rentMin, rent_max: rentMax, rent_note: note?.trim() || null })
    .eq("id", roomId);                    // trigger bumps last_confirmed_at
  revalidatePath("/owner");
}

export async function confirmStillAccurate(propertyId: string) {
  const { supabase } = await requireRole("owner", "admin");
  await supabase.from("properties")
    .update({ last_confirmed_at: new Date().toISOString(), reminder_sent_at: null })
    .eq("id", propertyId);
  revalidatePath("/owner");
}
```

Dashboard layout for each listing, aimed at phones:

```
┌───────────────────────────────────────────┐
│ Lakeview Boarding – Hindagala   ● Approved│
│ Updated 9 days ago  ⚠ please confirm      │
│ [ ✓ Everything is still accurate ]        │
│ Room A · Shared · 4 beds   [-] 2 free [+] │
│   160 sq ft · Rs. 10,000–12,000   [edit]  │
│ Room B · Single · 1 bed    [-] 0 free [+] │
│   100 sq ft · Rs. 15,000          [edit]  │
│ ★ 4.3 (12 reviews) · 1 awaiting reply →   │
│ 12 WhatsApp · 4 calls (last 30 days)      │
│ 2 new enquiries →                         │
└───────────────────────────────────────────┘
```

### 10.12 Freshness: cron, tokens and the confirm page

```json
// vercel.json
{ "crons": [{ "path": "/api/cron/freshness", "schedule": "30 2 * * *" }] }
```

```ts
// lib/token.ts
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.CONFIRM_SECRET!;
const sign = (s: string) => createHmac("sha256", SECRET).update(s).digest("base64url");

export function makeConfirmToken(propertyId: string, days = 14) {
  const payload = `${propertyId}.${Math.floor(Date.now() / 1000) + days * 86400}`;
  return `${payload}.${sign(payload)}`;
}

export function readConfirmToken(token: string): string | null {
  const [id, exp, sig] = token.split(".");
  if (!id || !exp || !sig) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return id;
}
```

```ts
// app/api/cron/freshness/route.ts
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendFreshnessReminder, sendHiddenNotice } from "@/lib/email";

export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return new NextResponse("Unauthorized", { status: 401 });

  const db = supabaseAdmin();
  const now = Date.now(), day = 86400_000;
  const iso = (ms: number) => new Date(ms).toISOString();

  // 1) 7+ days old, not reminded in the last 7 days, owner-managed → reminder email
  const { data: due } = await db.from("properties")
    .select("id, title, owner:profiles!properties_owner_id_fkey(email, full_name)")
    .eq("status", "approved").eq("managed_by_admin", false)
    .lt("last_confirmed_at", iso(now - 7 * day))
    .gt("last_confirmed_at", iso(now - 30 * day))
    .or(`reminder_sent_at.is.null,reminder_sent_at.lt.${iso(now - 7 * day)}`)
    .limit(90);                                     // stay under Resend's 100/day free limit
  let sent = 0;
  for (const p of due ?? []) {
    if (!p.owner?.email) continue;
    await sendFreshnessReminder(p.owner.email, p.title, p.id);
    await db.from("properties").update({ reminder_sent_at: new Date().toISOString() }).eq("id", p.id);
    sent++;
  }

  // 2) just crossed 30 days → tell owner it's hidden (search already excludes it)
  const { data: expired } = await db.from("properties")
    .select("id, title, owner:profiles!properties_owner_id_fkey(email)")
    .eq("status", "approved")
    .lt("last_confirmed_at", iso(now - 30 * day))
    .gt("last_confirmed_at", iso(now - 31 * day));
  for (const p of expired ?? []) if (p.owner?.email) await sendHiddenNotice(p.owner.email, p.title, p.id);

  return NextResponse.json({ reminded: sent, expired: expired?.length ?? 0 });
}
```

The reminder email body:

```
Hi <name>,
Is "<title>" still accurate? Students see "Updated 9 days ago" on your listing.

✓ Yes, nothing changed:   <SITE>/confirm/<token>
✎ Update free beds:       <SITE>/owner

Listings not confirmed for 30 days are hidden from search.
```

`/confirm/[token]` must **not** confirm on GET. Email security scanners open links automatically, which would mark listings fresh without the owner seeing anything. Render a page with a button that posts to a Server Action instead:

```tsx
// app/confirm/[token]/page.tsx
import { readConfirmToken } from "@/lib/token";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";

export default async function Confirm({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = readConfirmToken(token);
  if (!id) return <p className="p-6">This link has expired. Sign in to update your listing.</p>;

  async function confirm() {
    "use server";
    const pid = readConfirmToken(token);
    if (!pid) return;
    await supabaseAdmin().from("properties")
      .update({ last_confirmed_at: new Date().toISOString(), reminder_sent_at: null })
      .eq("id", pid).eq("status", "approved");
    redirect(`/confirm/${token}?done=1`);
  }

  return (
    <form action={confirm} className="mx-auto max-w-sm p-6 space-y-4 text-center">
      <h1 className="text-xl font-semibold">Is your boarding still accurate?</h1>
      <button className="btn-primary w-full">✓ Yes, nothing changed</button>
      <a href="/owner" className="block underline">No, update free beds</a>
    </form>
  );
}
```

Admin-managed listings get no emails. They show up on `/admin/stale`, sorted by oldest confirmation, each with a **Call** link and a **Confirmed by phone** button. Set aside about 30 minutes a week for this.

The freshness badge uses the same buckets as the SQL function:

```ts
// lib/freshness.ts
export type Freshness = "fresh" | "aging" | "stale" | "expired";
export function freshness(ts: string | Date): Freshness {
  const days = (Date.now() - new Date(ts).getTime()) / 86400_000;
  return days <= 7 ? "fresh" : days <= 14 ? "aging" : days <= 30 ? "stale" : "expired";
}
// fresh → green "Updated 3 days ago" · aging → grey · stale → amber "May be outdated"
```

### 10.13 Ratings and reviews

**Rules (show them above the review form and on `/terms`):**
- Only signed-in **student** accounts can review. Owners can't review, and nobody can review their own boarding.
- One review per student per boarding. A student can edit it, and every edit goes back to moderation.
- Every review is checked by the admin before it's public. Reviews are rejected for personal attacks, names or phone numbers of individuals, hate speech, or content that isn't about the stay. A review isn't rejected for being negative.
- Owners can't delete or edit reviews. They can post one public reply, and they can ask the admin to look at a review again (`flag_review`).

**Additions to `lib/schemas.ts`:**

```ts
const stars = z.coerce.number().int().min(1).max(5);
const optStars = z.preprocess((v) => (v === "" || v == null ? undefined : v), stars.optional());

export const reviewSchema = z.object({
  rating: stars,                                  // overall, required
  cleanliness: optStars,
  value_for_money: optStars,
  landlord: optStars,
  safety: optStars,
  body: z.string().trim().min(20, "Tell other students a little more (20+ characters)").max(1500),
  stay_period: z.string().trim().min(4).max(40),  // '2025–2026', 'Currently staying'
  anonymous: z.coerce.boolean().default(false),   // checkbox: "on" or absent
});
```

**Server Actions (`lib/actions/reviews.ts`):**

```ts
"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "../auth";
import { reviewSchema } from "../schemas";
import { notifyAdminNewReview, notifyOwnerNewReview } from "../email";

const shortName = (n?: string | null) => {
  const [first, last] = (n ?? "").trim().split(/\s+/);
  return first ? `${first}${last ? ` ${last[0]}.` : ""}` : "Student";
};

export async function submitReview(propertyId: string, _: unknown, fd: FormData) {
  const { supabase, user, profile } = await requireRole("student");
  const p = reviewSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { errors: p.error.flatten().fieldErrors };

  const since = new Date(Date.now() - 86400_000).toISOString();
  const { count } = await supabase.from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("student_id", user.id).gte("updated_at", since);
  if ((count ?? 0) >= 3) return { message: "You can post up to 3 reviews a day." };

  const { anonymous, ...fields } = p.data;
  const { error } = await supabase.from("reviews").upsert(
    { ...fields, property_id: propertyId, student_id: user.id,
      display_name: anonymous ? "Peradeniya student" : shortName(profile.full_name) },
    { onConflict: "property_id,student_id" },          // edit = same row, back to 'pending'
  );
  if (error) return { message: error.code === "42501" ? "Only student accounts can review boardings." : error.message };

  await notifyAdminNewReview(propertyId);
  revalidatePath(`/listing/${propertyId}`);
  return { ok: true, message: "Thanks! Your review will appear after a quick check (usually within a day)." };
}

export async function moderateReview(id: string, decision: "approve" | "reject", reason?: string) {
  const { supabase } = await requireRole("admin");
  const { data, error } = await supabase.from("reviews")
    .update(decision === "approve"
      ? { status: "approved", rejection_reason: null, flagged_at: null, flag_reason: null }
      : { status: "rejected", rejection_reason: reason || "Doesn't follow the review guidelines" })
    .eq("id", id).select("property_id").single();
  if (error) return { message: error.message };
  if (decision === "approve") await notifyOwnerNewReview(data.property_id);
  revalidatePath("/admin/reviews");
  revalidatePath(`/listing/${data.property_id}`);
}

export async function replyToReview(id: string, reply: string) {
  const { supabase } = await requireRole("owner", "admin");
  const { error } = await supabase.rpc("reply_to_review", { p_review: id, p_reply: reply });
  if (error) return { message: error.message };
  revalidatePath("/owner/reviews");
}

export async function flagReview(id: string, reason: string) {
  const { supabase } = await requireRole("owner", "admin");
  const { error } = await supabase.rpc("flag_review", { p_review: id, p_reason: reason });
  if (error) return { message: error.message };
  return { ok: true, message: "Sent to the admin. The review stays visible until they decide." };
}
```

**Listing page data.** Supabase doesn't enable PostgREST aggregate functions by default, so fetch the approved reviews and work out the sub-rating averages in TypeScript. A boarding has few enough reviews for this to be cheap:

```ts
const { data: reviews } = await supabase.from("reviews")
  .select("id, display_name, rating, cleanliness, value_for_money, landlord, safety, body, stay_period, owner_reply, owner_replied_at, created_at")
  .eq("property_id", id).eq("status", "approved")
  .order("created_at", { ascending: false });

const avg = (k: "cleanliness" | "value_for_money" | "landlord" | "safety") => {
  const xs = (reviews ?? []).map((r) => r[k]).filter((x): x is number => x != null);
  return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
};
// overall average and count come from properties.rating_avg / rating_count (kept by the trigger)
```

**Listing page layout:**

```
★ 4.3  ·  12 reviews
Cleanliness  ████████░░ 4.1      Landlord  █████████░ 4.6
Value        ███████░░░ 3.8      Safety    █████████░ 4.5
──────────────────────────────────────────────────────────
★★★★☆  Kasun P. · 2025–2026 · 3 weeks ago
"Quiet place, 10 minutes' walk to the Engineering faculty. Water
 sometimes stops in the evening..."
   ↳ Owner's reply: "Thanks Kasun, we installed a new tank in March."
──────────────────────────────────────────────────────────
[ Write a review ]   (students only; signed-out → "Sign in to review")
```

**Spotting fake reviews (admin queue).** Next to each pending review, show:
- How old the account is.
- Whether this student has an `enquiries` row or a `contact_events` row (with `user_id`) for this boarding.
- How many other reviews the account has written, and whether they're all 5★ or all 1★.
- Whether several reviews for one boarding arrived on the same day.

None of these blocks a review on its own. They help the admin decide.

### 10.14 SEO and PWA

- `generateMetadata` on `/listing/[id]`: title "2 beds free · Boys · Hindagala, near Peradeniya Uni", with the cover photo as the OG image. WhatsApp previews matter, because students share links in batch groups.
- `app/sitemap.ts`: all approved listings, plus `/search?gender=male` and `/search?gender=female`.
- Landing copy targets the phrases students search for: "boarding near Peradeniya university", "bodim Peradeniya" and "girls boarding Peradeniya".
- `app/manifest.ts`: name, icons and `display: "standalone"`. No service-worker caching in the MVP.

---

## 11. Seeding listings: owner onboarding in the field

This matters more than any code. **Students won't come back to a site with 5 listings.**

### 11.1 Targets

| Week | Approved listings | Verified |
|---|---|---|
| 3 | 10 (yours, entered via admin) | 5 |
| 6 | 30 | 15 |
| 9 (launch) | 50 | 25+ |

### 11.2 Where to find owners

- Walk the main boarding streets: Hindagala, Kandy Road (Peradeniya → Getambe), Gannoruwa, Murutalawa and the Pilimathalawa side.
- Look for "Boarding available / බෝඩිම් ඇත" signs and photograph them for the phone numbers.
- Check Facebook and WhatsApp boarding groups and call the posters.
- Ask senior students who are currently boarding to introduce you to their owners.
- Talk to shop owners near campus (boutiques, communication centres), who often know who has rooms.

### 11.3 Visit kit

- A one-page printed **flyer**: what it is, that it's free, and "Update with one tap on your phone".
- A **listing data sheet**, the paper version of the wizard: for each room, single/shared, beds and price range; plus advance, bills, rules, gender and contact.
- A **measuring tape** (or a laser measure) to record each room's length × width for the floor area. Owners rarely know it.
- Your phone, to take photos (with permission, and without people in them) and drop a **GPS pin while standing at the gate**.
- A consent line on the sheet that the owner signs: "I agree to list my boarding with these details and phone number."

### 11.4 Pitch (30 seconds)

> "I'm a Peradeniya student building a free site where students can see which boardings have empty beds. I'll put your place up today with photos. Students contact you directly on WhatsApp, and there's no commission. Once a week we'll check whether you still have free beds."

### 11.5 Ongoing

- Enter the listing the same day using `/admin/listings/new` and mark it verified with a note.
- Give the owner the claim code on a small card in case they want to manage it themselves.
- Every week, call the admin-managed listings on `/admin/stale`.

---

## 12. Safety, legal and trust

### 12.1 Positioning and terms

- You are a **listing directory**, not a party to any rental agreement. Say so in the terms and the footer.
- **Terms of use:** owners are responsible for accurate information, listings can be removed at your discretion, and no payments go through the site.
- **Privacy policy:** what you collect (emails, phone numbers, enquiries, contact clicks), why, how long you keep it, and how to request deletion. Follow Sri Lanka's **Personal Data Protection Act No. 9 of 2022**, and check which provisions are currently in force.
- **Owner consent:** record when and how consent was given, especially for admin-created listings (`admin_notes`: "Consent on paper, 2027-01-10").

### 12.2 Student safety page (`/safety`, linked from every listing)

- Visit the boarding in person before paying any advance, and bring a friend.
- Never pay an advance to someone you haven't met at the property.
- Get a written receipt for the advance and agree the refund conditions.
- Check the electricity and water arrangements, and whether the meter is shared.
- Report anything suspicious with the "Report" button.

### 12.3 Trust features in the MVP

| Feature | How |
|---|---|
| Admin approval | Nothing goes live as `pending` |
| Verified badge | A phone call plus a location check, with the date stated |
| Freshness | "Updated N days ago" on every listing, and hidden after 30 days |
| Reports | Three open reports trigger automatic review: the admin is notified and can suspend |
| Reviews | Student accounts only, one per boarding, moderated before going public, owner can reply but not delete |
| Price ranges and room facts | Every room shows a min–max monthly price, its size and its beds, so students can compare before calling. "Wrong price" is a report reason |
| Phone harvesting | Numbers are shown only after a tap, and every tap is logged |
| Location privacy | Owners can show an approximate location (~200 m). This is recommended for girls-only boardings |
| Photo privacy | EXIF and GPS are stripped on upload, and photos must not show people |

### 12.4 Relationship with the university

`studaccommodation.pdn.ac.lk` already exists. Don't present yourself as official, and don't use university logos. Contact the student welfare office or the accommodation unit at some point. They may be glad to have an availability layer, and an endorsement or link from them would be your best growth channel.

---

## 13. Testing

### 13.1 Unit tests (Vitest)

- `schemas.ts`: phone normalisation (`0771234567` → `+94771234567`), room vacant ≤ total, single = 1 bed, rent max ≥ min, the Peradeniya lat/lng bounding box, and `searchParamsSchema` (multi-value `areas`, `near` parsing, min ≤ max checks, a bad URL falls back to the default search).
- `freshness.ts`: boundaries at 7, 14 and 30 days.
- `token.ts`: valid, tampered, expired and wrong-length signatures.
- `format.ts`: LKR formatting and the distance/walking-time strings.

### 13.2 Database and RLS tests (pgTAP, run with `supabase test db`)

| Case | Expected |
|---|---|
| anon selects `properties` | Only `approved` rows |
| anon selects `property_private` | 0 rows |
| anon calls `get_contact` on a pending listing | Empty, no event logged |
| Owner A updates owner B's room | 0 rows affected |
| Owner sets their own `status = 'approved'` | Exception |
| Owner sets `verified_at` | Exception |
| Student inserts a property | RLS violation |
| Student calls `become_owner()`, then inserts a property | Succeeds |
| Owner uploads to another user's storage folder | Denied |
| Room update | Bumps `properties.last_confirmed_at` |
| `search_listings` with gender, rent and distance filters | Correct ids and order on fixture data |
| Listing with `last_confirmed_at` 31 days ago | Excluded from search |
| `show_exact_location = false` | Public `location` ≠ `exact_location`, within ~250 m |
| Room with `rent_max < rent_min`, or a single room with 2 beds | Check violation |
| Price filter Rs. 11,000–14,000 vs a room priced 10,000–12,000 | Matches (ranges overlap) |
| Price filter max Rs. 9,000 vs a room priced 10,000–12,000 | No match |
| `p_room_type = 'shared'`, `p_max_room_beds = 2`, `p_min_area_sqft = 120`: boarding with one 2-bed 100 sq ft room and one 4-bed 160 sq ft room | **No match** (no single room passes all three) |
| `p_min_people = 5`, `p_max_people = 8` | Only boardings whose total beds (all rooms) are 5–8 |
| `p_areas = {Hindagala, Gannoruwa}` | Only those areas |
| `p_near_lat/lng` set to a faculty, `p_max_distance_m = 1000` | Distance measured from that pin, not the university point |
| Owner inserts a review | RLS violation (not a student) |
| Student reviews the same boarding twice (plain insert) | Unique violation |
| Student inserts a review with `status = 'approved'` | Saved as `pending` |
| anon selects reviews | Only `approved` rows |
| Admin approves a review | `properties.rating_avg` and `rating_count` update |
| Student edits an approved review | Goes back to `pending`; the rating no longer counts it |
| Owner updates `rating_avg` directly | Exception |
| Owner calls `reply_to_review` on another owner's review | Exception |
| `p_min_rating = 4` | Only listings with `rating_avg >= 4` |

### 13.3 End-to-end (Playwright, against a local Supabase)

1. Owner signs in (use Inbucket, the local email catcher from `supabase start`, for magic links), completes the wizard and submits.
2. Admin approves and verifies.
3. Student filters by "Girls, ≤ Rs. 15,000, 1 km", the listing appears, they open it, tap WhatsApp, and the URL starts with `https://wa.me/94`.
4. Owner decreases vacant beds to 0, and the listing disappears from search.
5. Cron route with a fake old date: reminder sent, confirm page posts, and freshness resets.
6. Student sets several filters at once (price 8,000–12,000, shared, ≤ 2 per room, ≥ 120 sq ft, Hindagala). The URL holds them all, reloading keeps them, and removing a chip updates the results.
7. Student writes a review, which doesn't appear yet. Admin approves it, and it appears with the card rating updated. Owner replies, and the reply shows under the review.

### 13.4 Manual checks

- A cheap Android phone on Chrome over mobile data, and Safari on iPhone. Check that the filter sheet is usable with one thumb.
- The wizard with flaky network: does the draft survive a reload?

### 13.5 CI (`.github/workflows/ci.yml`)

Lint, typecheck and Vitest on every push. Run pgTAP and Playwright on PRs to `main` using `supabase/setup-cli`.

---

## 14. Deployment and operations

### 14.1 Environment variables (Vercel, and `.env.local`)

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only |
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.lk` |
| `UNIVERSITY_ID` | Seeded Peradeniya UUID |
| `RESEND_API_KEY` | |
| `EMAIL_FROM` | `Bodim Tracker <noreply@yourdomain.lk>` |
| `ADMIN_EMAIL` | Your address for admin notices |
| `CRON_SECRET` | Vercel sends it as `Authorization: Bearer …` |
| `CONFIRM_SECRET` | 32+ random bytes for HMAC |

### 14.2 Supabase settings

- Auth → URL configuration: the site URL and redirect URLs (localhost, preview and production).
- Auth → SMTP: Resend, so magic links come from your domain.
- Auth → Providers: Google, with its OAuth client set up in Google Cloud Console.
- Storage: the `property-photos` bucket, public, 1 MB limit.
- The project **pauses after 7 days of inactivity** on the free tier. The daily cron queries the DB, which keeps it awake.

### 14.3 Backups

The free tier has no downloadable daily backups. Add a weekly GitHub Action that runs `supabase db dump --data-only` (and the schema) using a `SUPABASE_DB_URL` secret, and uploads the result as a workflow artifact with 30-day retention. **Use a private repo** for this.

### 14.4 Monitoring

- Vercel → Logs: watch `/api/cron/freshness` each day for the first two weeks.
- A weekly SQL check (save it in the Supabase SQL editor):

```sql
select freshness(last_confirmed_at) bucket, count(*) from properties where status = 'approved' group by 1;
select date_trunc('week', created_at) wk, kind, count(*) from contact_events group by 1, 2 order by 1 desc;
select count(*) filter (where resolved_at is null) open_reports from listing_reports;
select status, count(*), count(*) filter (where flagged_at is not null) flagged from reviews group by 1;
```

---

## 15. Launch and validation metrics

### 15.1 Launch plan

1. **Soft launch (week 9):** 20–30 beta students. Fix issues.
2. **Public launch:** time it **2–4 weeks before a new intake** reaches Peradeniya, which is when demand peaks.
   - Post in faculty and batch Facebook and WhatsApp groups, using share-friendly listing links.
   - Put flyers with a QR code at canteens, the library and bus halts (with permission).
   - Ask senior students and faculty union reps to share it with freshers.
   - Tell owners: "Share your listing link." Each one is a distribution channel.
3. **Weekly:** onboard 5 new owners, and run the stale-listing calls.

### 15.2 Metrics

| Metric | Source | Target by week 4 after launch |
|---|---|---|
| Approved listings | DB | ≥ 60 |
| % approved listings fresh or aging (≤ 14 days) | DB | ≥ 70% |
| Weekly unique searchers | Vercel Analytics | ≥ 300 in season |
| Contact clicks per week | `contact_events` | Growing week on week |
| Search → contact conversion | Analytics events | ≥ 8% |
| Owners self-managing (not admin-managed) | DB | ≥ 30% |
| Approved reviews | `reviews` | ≥ 40 (ask beta students and current boarders to review where they live now) |
| Most-used filters | Analytics `search` event with the filter keys | Know which 3–4 filters to put first in the sheet |
| "Found my boarding here" | Short survey or WhatsApp follow-up | ≥ 15 students |

**Decision point, 6 weeks after launch:** if contact clicks are growing and ≥ 70% of listings are fresh, the core idea works, so expand ([section 16](#16-after-the-mvp)). If students search but don't click, look at listing quality and prices. If listings go stale, simplify updates further, for example with WhatsApp-based updates.

---

## 16. After the MVP

In rough priority order:

1. **WhatsApp availability updates:** the owner replies "2" to a WhatsApp message to set free beds, using the WhatsApp Business Cloud API. This would cut staleness most.
2. **Verified-stay reviews:** the owner confirms a student stayed, and that review gets a "Verified stay" badge.
3. **Roommate matching:** "I need 1 more person for a 2-bed room near Hindagala."
4. **Saved searches and alerts:** "Email me when a girls' boarding under Rs. 12k within 1 km gets a free bed."
5. **More universities:** add rows to `universities`, a campus selector and an `area` list per campus.
6. **Walking distance and time** via OSRM or OpenRouteService.
7. **Monetisation:** featured listings or a small monthly fee for owners with several properties. Move to Vercel Pro or Cloudflare at that point.
8. SMS reminders for owners without email.

---

## 17. Checklist

### Before code
- [ ] 15 student and 10 owner interviews done
- [ ] At least 10 owners committed
- [ ] Name, domain and pitch chosen

### Build
- [ ] Next.js 16 app, Supabase project (Singapore region), PostGIS enabled
- [ ] Schema, triggers and functions migrated; Peradeniya seeded; admin role set
- [ ] RLS and storage policies in place, with pgTAP tests passing
- [ ] Magic link + Google login, `/welcome` role choice
- [ ] Owner wizard (7 steps, drafts, photos, pin picker; every room has single/shared, beds, floor area and a price range)
- [ ] Admin review, verification, admin-created listings, claim codes
- [ ] Search RPC and all custom filters (price range, single/shared, free beds, people per room, floor area, total people, gender, areas, distance from campus or a pin, facilities, available by, rating), list and map views
- [ ] Listing page, cost breakdown, WhatsApp/call via `get_contact`, enquiries, reports
- [ ] Owner dashboard with quick vacancy updates and "still accurate"
- [ ] Freshness cron, HMAC confirm page (POST, not GET), `/admin/stale`
- [ ] Resend domain verified and Supabase SMTP set
- [ ] Ratings and reviews: form, moderation queue, owner reply and flag, rating on cards and in search
- [ ] Safety, terms and privacy pages
- [ ] PWA manifest, sitemap, OG previews
- [ ] CI (lint, typecheck, unit, RLS, e2e) and weekly backup Action

### Launch
- [ ] ≥ 50 approved listings, ≥ 25 verified
- [ ] Beta with 20–30 students; top issues fixed
- [ ] Launch posts and flyers ready, timed before the intake
- [ ] Weekly metrics query saved; stale-call routine scheduled
