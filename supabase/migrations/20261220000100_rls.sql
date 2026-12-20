-- Row Level Security and storage policies (MVP guide sections 7 and 7.1).

-- Explicit Data API grants. Newer Supabase projects may not grant these by default;
-- RLS below still decides which rows each role can see or change.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant insert on public.listing_reports to anon;
grant usage, select on all sequences in schema public to anon, authenticated;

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

-- ============ Storage (7.1) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', true, 1048576, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-photos'
              and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'property-photos'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
