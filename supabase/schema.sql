create table if not exists public.job_requests (
  id bigint primary key,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.job_requests enable row level security;

create policy "Public demo reads" on public.job_requests
  for select using (true);

create policy "Public demo writes" on public.job_requests
  for insert with check (true);

create policy "Public demo updates" on public.job_requests
  for update using (true) with check (true);
