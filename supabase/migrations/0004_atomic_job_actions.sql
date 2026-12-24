-- Atomic job actions prevent partial quote acceptance or a missing accepted_quote_id.
create or replace function public.accept_job_quote(p_job_id uuid, p_quote_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_homeowner uuid;
begin
  select homeowner_id into v_homeowner
  from public.job_requests
  where id = p_job_id;

  if v_homeowner is null or v_homeowner <> auth.uid() then
    raise exception 'Only the homeowner who posted this job can accept a quote.';
  end if;

  if not exists (
    select 1
    from public.job_requests r
    join public.quotes q on q.job_request_id = r.id
    where r.id = p_job_id
      and r.status = 'open'
      and q.id = p_quote_id
      and q.status = 'sent'
  ) then
    raise exception 'This quote can no longer be accepted.';
  end;

  update public.quotes
  set status = 'declined'
  where job_request_id = p_job_id
    and id <> p_quote_id
    and status = 'sent';

  update public.quotes
  set status = 'accepted'
  where id = p_quote_id
    and job_request_id = p_job_id
    and status = 'sent';

  update public.job_requests
  set status = 'accepted', accepted_quote_id = p_quote_id
  where id = p_job_id
    and homeowner_id = auth.uid()
    and status = 'open';
end;
$$;

create or replace function public.mark_job_completed(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.job_requests
    where id = p_job_id
      and homeowner_id = auth.uid()
      and status = 'accepted'
  ) then
    raise exception 'Only the homeowner can complete an accepted job.';
  end;

  update public.job_requests
  set status = 'completed'
  where id = p_job_id
    and homeowner_id = auth.uid()
    and status = 'accepted';
end;
$$;

create or replace function public.cancel_job_request(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.job_requests
  set status = 'cancelled'
  where id = p_job_id
    and homeowner_id = auth.uid()
    and status = 'open';
  if not found then
    raise exception 'Only an open request owned by you can be cancelled.';
  end;
end;
$$;

revoke execute on function public.accept_job_quote(uuid, uuid) from public, anon;
revoke execute on function public.mark_job_completed(uuid) from public, anon;
revoke execute on function public.cancel_job_request(uuid) from public, anon;

grant execute on function public.accept_job_quote(uuid, uuid) to authenticated, service_role;
grant execute on function public.mark_job_completed(uuid) to authenticated, service_role;
grant execute on function public.cancel_job_request(uuid) to authenticated, service_role;
