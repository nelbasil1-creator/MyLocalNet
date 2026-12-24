-- MyLocalNet stage 1: accounts, providers, job requests, quotes and reviews.
-- Safe to run more than once.

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('homeowner', 'provider')),
  full_name text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  area text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.providers (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  business_name text not null default '',
  category text not null default 'Other',
  services text[] not null default '{}',
  service_areas text[] not null default '{}',
  phone text not null default '',
  whatsapp text not null default '',
  bio text not null default '',
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.job_requests (
  id uuid primary key default gen_random_uuid(),
  homeowner_id uuid not null references public.profiles(user_id) on delete cascade,
  category text not null,
  area text not null default '',
  description text not null,
  timing text not null default 'This week',
  status text not null default 'open' check (status in ('open', 'accepted', 'completed', 'cancelled')),
  accepted_quote_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  job_request_id uuid not null references public.job_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  amount_zar numeric(10,2) not null check (amount_zar > 0),
  details text not null default '',
  availability text not null default '',
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (job_request_id, provider_id)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  job_request_id uuid not null unique references public.job_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  homeowner_id uuid not null references public.profiles(user_id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Helpers in a private schema (not exposed through the API).
-- Security definer avoids policy recursion between job_requests and quotes.
-- ---------------------------------------------------------------

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_request_owner(rid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.job_requests r
    where r.id = rid and r.homeowner_id = auth.uid()
  );
$$;

revoke execute on function private.is_request_owner(uuid) from public, anon;
grant execute on function private.is_request_owner(uuid) to authenticated, service_role;

-- True when the signed-in user is the homeowner who received a quote from this provider.
create or replace function private.homeowner_has_quote_from(pid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.quotes q
    join public.job_requests r on r.id = q.job_request_id
    where q.provider_id = pid and r.homeowner_id = auth.uid()
  );
$$;

revoke execute on function private.homeowner_has_quote_from(uuid) from public, anon;
grant execute on function private.homeowner_has_quote_from(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------
-- New users: create the profile (and provider listing) from sign-up details
-- ---------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data->>'role', 'homeowner');
begin
  if v_role not in ('homeowner', 'provider') then
    v_role := 'homeowner';
  end if;

  insert into public.profiles (user_id, role, full_name, phone, whatsapp, area)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'whatsapp', ''),
    coalesce(new.raw_user_meta_data->>'area', '')
  )
  on conflict (user_id) do nothing;

  if v_role = 'provider' then
    insert into public.providers (user_id, business_name, category, services, service_areas, phone, whatsapp, bio)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'business_name', ''),
      coalesce(new.raw_user_meta_data->>'category', 'Other'),
      coalesce(array(select jsonb_array_elements_text(coalesce(new.raw_user_meta_data->'services', '[]'::jsonb))), '{}'),
      coalesce(array(select jsonb_array_elements_text(coalesce(new.raw_user_meta_data->'service_areas', '[]'::jsonb))), '{}'),
      coalesce(new.raw_user_meta_data->>'phone', ''),
      coalesce(new.raw_user_meta_data->>'whatsapp', ''),
      coalesce(new.raw_user_meta_data->>'bio', '')
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.providers enable row level security;
alter table public.job_requests enable row level security;
alter table public.quotes enable row level security;
alter table public.reviews enable row level security;

-- profiles: personal details stay private to their owner, plus a provider
-- can see the homeowner's contact details once that homeowner accepted their quote
drop policy if exists "profiles: own read" on public.profiles;
create policy "profiles: own read" on public.profiles for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "profiles: accepted homeowner read" on public.profiles;
create policy "profiles: accepted homeowner read" on public.profiles for select to authenticated
  using (
    exists (
      select 1 from public.quotes q
      join public.job_requests r on r.id = q.job_request_id
      where q.provider_id = auth.uid()
        and q.status = 'accepted'
        and r.homeowner_id = profiles.user_id
    )
  );

drop policy if exists "profiles: own update" on public.profiles;
create policy "profiles: own update" on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- providers: listings with is_public = true are visible to everyone
drop policy if exists "providers: public read" on public.providers;
create policy "providers: public read" on public.providers for select to anon, authenticated
  using (is_public);

-- a homeowner can always see the contact details of a provider who quoted on their job
drop policy if exists "providers: quoting provider read" on public.providers;
create policy "providers: quoting provider read" on public.providers for select to authenticated
  using (private.homeowner_has_quote_from(user_id));

drop policy if exists "providers: own insert" on public.providers;
create policy "providers: own insert" on public.providers for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "providers: own update" on public.providers;
create policy "providers: own update" on public.providers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- job requests: the homeowner sees their own; a provider sees open requests
-- in their trade, and any request they have quoted on
drop policy if exists "job_requests: owner or matched provider read" on public.job_requests;
create policy "job_requests: owner or matched provider read" on public.job_requests for select to authenticated
  using (
    homeowner_id = auth.uid()
    or (
      status = 'open'
      and exists (
        select 1 from public.providers p
        where p.user_id = auth.uid() and p.category = job_requests.category
      )
    )
    or exists (
      select 1 from public.quotes q
      where q.job_request_id = job_requests.id and q.provider_id = auth.uid()
    )
  );

drop policy if exists "job_requests: owner insert" on public.job_requests;
create policy "job_requests: owner insert" on public.job_requests for insert to authenticated
  with check (homeowner_id = auth.uid());

drop policy if exists "job_requests: owner update" on public.job_requests;
create policy "job_requests: owner update" on public.job_requests for update to authenticated
  using (homeowner_id = auth.uid()) with check (homeowner_id = auth.uid());

-- quotes: the provider who sent it and the homeowner who asked can read it
drop policy if exists "quotes: provider or owner read" on public.quotes;
create policy "quotes: provider or owner read" on public.quotes for select to authenticated
  using (provider_id = auth.uid() or private.is_request_owner(job_request_id));

drop policy if exists "quotes: provider insert" on public.quotes;
create policy "quotes: provider insert" on public.quotes for insert to authenticated
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.job_requests r
      where r.id = job_request_id and r.status = 'open'
    )
  );

drop policy if exists "quotes: provider update own" on public.quotes;
create policy "quotes: provider update own" on public.quotes for update to authenticated
  using (provider_id = auth.uid() and status = 'sent')
  with check (provider_id = auth.uid() and status = 'sent');

drop policy if exists "quotes: owner update" on public.quotes;
create policy "quotes: owner update" on public.quotes for update to authenticated
  using (private.is_request_owner(job_request_id))
  with check (private.is_request_owner(job_request_id));

-- reviews: published reviews are public; only the homeowner of a completed,
-- accepted job can write one
drop policy if exists "reviews: public read" on public.reviews;
create policy "reviews: public read" on public.reviews for select to anon, authenticated
  using (is_published);

drop policy if exists "reviews: homeowner insert after completed job" on public.reviews;
create policy "reviews: homeowner insert after completed job" on public.reviews for insert to authenticated
  with check (
    homeowner_id = auth.uid()
    and exists (
      select 1
      from public.job_requests r
      join public.quotes q on q.job_request_id = r.id
      where r.id = reviews.job_request_id
        and r.homeowner_id = auth.uid()
        and r.status = 'completed'
        and q.status = 'accepted'
        and q.provider_id = reviews.provider_id
    )
  );

-- ---------------------------------------------------------------
-- Data API grants (required, or supabase-js returns 42501)
-- ---------------------------------------------------------------

grant select, insert, update, delete on table public.profiles to authenticated, service_role;

grant select on table public.providers to anon;
grant select, insert, update, delete on table public.providers to authenticated, service_role;

grant select, insert, update, delete on table public.job_requests to authenticated, service_role;

grant select, insert, update, delete on table public.quotes to authenticated, service_role;

grant select on table public.reviews to anon;
grant select, insert, update, delete on table public.reviews to authenticated, service_role;
