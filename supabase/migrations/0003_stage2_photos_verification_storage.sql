-- MyLocalNet stage 2, part 2: listing photos, verification documents and their storage.
-- Safe to run more than once.

-- Fuller profile and verification document columns
alter table public.providers add column if not exists verification_doc_path text not null default '';
alter table public.providers add column if not exists years_experience integer
  check (years_experience is null or years_experience between 0 and 80);

-- Admins read every quote for the dashboard counts
drop policy if exists "quotes: admin read" on public.quotes;
create policy "quotes: admin read" on public.quotes for select to authenticated
  using (private.is_platform_admin());

-- Listing photos: the photo limit depends on the package (Basic 2, Standard 8, Pro+AI 12)
create table if not exists public.mln_listing_photos (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

alter table public.mln_listing_photos enable row level security;

drop policy if exists "mln_listing_photos: read" on public.mln_listing_photos;
create policy "mln_listing_photos: read" on public.mln_listing_photos for select to anon, authenticated
  using (
    provider_id = auth.uid()
    or exists (
      select 1 from public.providers p
      where p.user_id = mln_listing_photos.provider_id
        and p.is_public and p.tier_status = 'active'
    )
  );

drop policy if exists "mln_listing_photos: owner insert" on public.mln_listing_photos;
create policy "mln_listing_photos: owner insert" on public.mln_listing_photos for insert to authenticated
  with check (
    provider_id = auth.uid()
    and (select count(*) from public.mln_listing_photos x where x.provider_id = auth.uid())
        < (select case p.tier when 'basic' then 2 when 'standard' then 8 else 12 end
           from public.providers p where p.user_id = auth.uid())
  );

drop policy if exists "mln_listing_photos: owner delete" on public.mln_listing_photos;
create policy "mln_listing_photos: owner delete" on public.mln_listing_photos for delete to authenticated
  using (provider_id = auth.uid());

grant select on table public.mln_listing_photos to anon;
grant select, insert, delete on table public.mln_listing_photos to authenticated, service_role;

-- Buckets
-- Verification documents (ID and business papers): private, one folder per provider
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mln-verification', 'mln-verification', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Listing photos: public, shown on provider profiles
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mln-listing-photos', 'mln-listing-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Storage policies (storage.objects already has row level security on)
drop policy if exists "mln-verification: upload own" on storage.objects;
create policy "mln-verification: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'mln-verification' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mln-verification: read own" on storage.objects;
create policy "mln-verification: read own" on storage.objects for select to authenticated
  using (bucket_id = 'mln-verification' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mln-verification: delete own" on storage.objects;
create policy "mln-verification: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'mln-verification' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mln-verification: admin read" on storage.objects;
create policy "mln-verification: admin read" on storage.objects for select to authenticated
  using (bucket_id = 'mln-verification' and private.is_platform_admin());

drop policy if exists "mln-listing-photos: upload own" on storage.objects;
create policy "mln-listing-photos: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'mln-listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "mln-listing-photos: delete own" on storage.objects;
create policy "mln-listing-photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'mln-listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
