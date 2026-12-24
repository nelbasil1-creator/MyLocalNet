-- MyLocalNet stage 2: subscription packages, admin dashboard, verification,
-- provider stats, Abby catalogue and in-app messaging.
-- Safe to run more than once.

-- ---------------------------------------------------------------
-- Platform admins (added by the platform owner only; no client writes)
-- ---------------------------------------------------------------

create table if not exists public.mln_platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.mln_platform_admins enable row level security;

drop policy if exists "mln_platform_admins: self read" on public.mln_platform_admins;
create policy "mln_platform_admins: self read" on public.mln_platform_admins for select to authenticated
  using (user_id = auth.uid());

grant select on table public.mln_platform_admins to authenticated, service_role;

-- ---------------------------------------------------------------
-- Provider package, status and verification columns
-- ---------------------------------------------------------------

alter table public.providers add column if not exists tier text not null default 'basic'
  check (tier in ('basic', 'standard', 'pro_ai'));
alter table public.providers add column if not exists tier_status text not null default 'active'
  check (tier_status in ('active', 'suspended'));
alter table public.providers add column if not exists verification_status text not null default 'none'
  check (verification_status in ('none', 'submitted', 'verified', 'rejected'));
alter table public.providers add column if not exists verified_at timestamptz;
alter table public.providers add column if not exists availability text not null default '';

-- ---------------------------------------------------------------
-- New tables
-- ---------------------------------------------------------------

-- profile views and contact clicks, for provider stats
create table if not exists public.mln_provider_events (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  kind text not null check (kind in ('profile_view', 'call_click', 'whatsapp_click')),
  created_at timestamptz not null default now()
);

-- Pro+AI price list / catalogue, read by Abby and used to draft quotes
create table if not exists public.mln_catalogue_items (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  unit_price_zar numeric(10,2) not null check (unit_price_zar >= 0),
  unit text not null default '',
  created_at timestamptz not null default now()
);

-- in-app messages between the homeowner and a provider who quoted on their job
create table if not exists public.mln_messages (
  id uuid primary key default gen_random_uuid(),
  job_request_id uuid not null references public.job_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(user_id) on delete cascade,
  sender_id uuid not null references public.profiles(user_id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Helpers in the private schema
-- ---------------------------------------------------------------

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_platform_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.mln_platform_admins a where a.user_id = auth.uid());
$$;

revoke execute on function private.is_platform_admin() from public, anon;
grant execute on function private.is_platform_admin() to authenticated, service_role;

-- True when the signed-in user is either the provider who quoted on the job or the homeowner who posted it
create or replace function private.can_message(rid uuid, pid uuid)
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
    where q.job_request_id = rid
      and q.provider_id = pid
      and (pid = auth.uid() or r.homeowner_id = auth.uid())
  );
$$;

revoke execute on function private.can_message(uuid, uuid) from public, anon;
grant execute on function private.can_message(uuid, uuid) to authenticated, service_role;

-- Providers cannot change their own package, status or verified badge.
-- Only the platform admin can. A provider may only request verification.
create or replace function private.guard_provider_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not private.is_platform_admin() then
    new.tier := 'basic';
    new.tier_status := 'active';
    new.verification_status := 'none';
    new.verified_at := null;
  end if;
  return new;
end;
$$;

create or replace function private.guard_provider_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not private.is_platform_admin() then
    new.user_id := old.user_id;
    new.tier := old.tier;
    new.tier_status := old.tier_status;
    new.verified_at := old.verified_at;
    if new.verification_status is distinct from old.verification_status then
      if not (new.verification_status = 'submitted' and old.verification_status in ('none', 'rejected')) then
        raise exception 'Only the platform can change verification. You can request it.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists providers_guard_insert on public.providers;
create trigger providers_guard_insert before insert on public.providers
  for each row execute function private.guard_provider_insert();

drop trigger if exists providers_guard_update on public.providers;
create trigger providers_guard_update before update on public.providers
  for each row execute function private.guard_provider_update();

-- ---------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------

alter table public.mln_provider_events enable row level security;
alter table public.mln_catalogue_items enable row level security;
alter table public.mln_messages enable row level security;

-- providers: a listing shows only while it is public AND the package is active
drop policy if exists "providers: public read" on public.providers;
create policy "providers: public read" on public.providers for select to anon, authenticated
  using (is_public and tier_status = 'active');

drop policy if exists "providers: own read" on public.providers;
create policy "providers: own read" on public.providers for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "providers: admin read" on public.providers;
create policy "providers: admin read" on public.providers for select to authenticated
  using (private.is_platform_admin());

drop policy if exists "providers: admin update" on public.providers;
create policy "providers: admin update" on public.providers for update to authenticated
  using (private.is_platform_admin()) with check (private.is_platform_admin());

-- profiles and job requests: admins can read them for the dashboard counts
drop policy if exists "profiles: admin read" on public.profiles;
create policy "profiles: admin read" on public.profiles for select to authenticated
  using (private.is_platform_admin());

drop policy if exists "job_requests: admin read" on public.job_requests;
create policy "job_requests: admin read" on public.job_requests for select to authenticated
  using (private.is_platform_admin());

-- quotes: only Standard and Pro+AI listings can send quotes
drop policy if exists "quotes: provider insert" on public.quotes;
create policy "quotes: provider insert" on public.quotes for insert to authenticated
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.providers p
      where p.user_id = auth.uid() and p.tier <> 'basic' and p.tier_status = 'active'
    )
    and exists (
      select 1 from public.job_requests r
      where r.id = job_request_id and r.status = 'open'
    )
  );

-- provider events: anyone may record a view or contact click on a live listing; owners read their own
drop policy if exists "mln_provider_events: visitor insert" on public.mln_provider_events;
create policy "mln_provider_events: visitor insert" on public.mln_provider_events for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.providers p
      where p.user_id = provider_id and p.is_public and p.tier_status = 'active'
    )
  );

drop policy if exists "mln_provider_events: owner read" on public.mln_provider_events;
create policy "mln_provider_events: owner read" on public.mln_provider_events for select to authenticated
  using (provider_id = auth.uid());

-- catalogue: the Pro+AI provider manages their own items; the items of a live Pro+AI listing are public
drop policy if exists "mln_catalogue_items: read" on public.mln_catalogue_items;
create policy "mln_catalogue_items: read" on public.mln_catalogue_items for select to anon, authenticated
  using (
    provider_id = auth.uid()
    or exists (
      select 1 from public.providers p
      where p.user_id = mln_catalogue_items.provider_id
        and p.is_public and p.tier = 'pro_ai' and p.tier_status = 'active'
    )
  );

drop policy if exists "mln_catalogue_items: pro insert" on public.mln_catalogue_items;
create policy "mln_catalogue_items: pro insert" on public.mln_catalogue_items for insert to authenticated
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.providers p
      where p.user_id = auth.uid() and p.tier = 'pro_ai' and p.tier_status = 'active'
    )
  );

drop policy if exists "mln_catalogue_items: pro update" on public.mln_catalogue_items;
create policy "mln_catalogue_items: pro update" on public.mln_catalogue_items for update to authenticated
  using (provider_id = auth.uid())
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.providers p
      where p.user_id = auth.uid() and p.tier = 'pro_ai' and p.tier_status = 'active'
    )
  );

drop policy if exists "mln_catalogue_items: owner delete" on public.mln_catalogue_items;
create policy "mln_catalogue_items: owner delete" on public.mln_catalogue_items for delete to authenticated
  using (provider_id = auth.uid());

-- messages: only the homeowner and the quoting provider can read or write, and only Standard or Pro+AI can receive them
drop policy if exists "mln_messages: participants read" on public.mln_messages;
create policy "mln_messages: participants read" on public.mln_messages for select to authenticated
  using (private.can_message(job_request_id, provider_id));

drop policy if exists "mln_messages: participants send" on public.mln_messages;
create policy "mln_messages: participants send" on public.mln_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and private.can_message(job_request_id, provider_id)
    and exists (
      select 1 from public.providers p
      where p.user_id = provider_id and p.tier <> 'basic' and p.tier_status = 'active'
    )
  );

-- ---------------------------------------------------------------
-- Data API grants (required, or supabase-js returns 42501)
-- ---------------------------------------------------------------

alter table public.providers enable row level security;
grant select, insert, update, delete on table public.providers to authenticated, service_role;

grant insert on table public.mln_provider_events to anon;
grant insert on table public.mln_provider_events to authenticated;
grant select on table public.mln_provider_events to authenticated, service_role;

grant select on table public.mln_catalogue_items to anon;
grant select on table public.mln_catalogue_items to authenticated;
grant insert, update, delete on table public.mln_catalogue_items to authenticated, service_role;

grant select, insert on table public.mln_messages to authenticated, service_role;
