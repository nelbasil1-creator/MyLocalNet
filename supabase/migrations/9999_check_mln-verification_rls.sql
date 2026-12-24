-- Storage RLS check for bucket 'mln-verification'. Leaves nothing behind: every test row is
-- rolled back. Fails (and so fails the sync) if the bucket is public, an anonymous
-- visitor can see any file, or the files are not shared the way access_model says.
do $check$
declare
  bucket constant text := 'mln-verification';
  -- 'per-user' (the default): each signed-in user may see and upload only their own
  --   <user id>/ folder. Use it for anything belonging to one person.
  -- 'shared': every signed-in user may read every file in the bucket — a members-only
  --   library, where one person uploads and the rest download. Still private, and
  --   still invisible to anonymous visitors. Use it only when that is the intent.
  access_model constant text := 'per-user';
  user_a constant uuid := '00000000-0000-4000-8000-00000000000a';
  user_b constant uuid := '00000000-0000-4000-8000-00000000000b';
  is_public boolean;
  seeded int;
  uid_ok boolean;
  a_sees int;
  a_own int;
  anon_sees int;
  cross_write_refused boolean;
begin
  if access_model not in ('per-user', 'shared') then
    raise exception 'Storage RLS check (%): access_model must be per-user or shared, not %', bucket, access_model;
  end if;

  select public into is_public from storage.buckets where id = bucket;
  if is_public is null then
    raise exception 'Storage RLS check (%): the bucket does not exist', bucket;
  end if;

  begin
    insert into storage.objects (bucket_id, name) values
      (bucket, user_a || '/rls-check-a.txt'),
      (bucket, user_b || '/rls-check-b.txt');
    select count(*) into seeded from storage.objects
      where bucket_id = bucket and name like '%/rls-check-_.txt';

    begin  -- as user A
      perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
      set local role authenticated;
      uid_ok := auth.uid() is not distinct from user_a;
      select count(*), count(*) filter (where name like user_a || '/%') into a_sees, a_own
        from storage.objects where bucket_id = bucket and name like '%/rls-check-_.txt';
      begin
        insert into storage.objects (bucket_id, name) values (bucket, user_b || '/rls-check-x.txt');
        cross_write_refused := false;
      exception when insufficient_privilege then
        cross_write_refused := true;
      end;
      raise exception 'rls-check-undo';
    exception when raise_exception then
      if sqlerrm <> 'rls-check-undo' then raise; end if;
    end;

    begin  -- as an anonymous visitor
      perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
      set local role anon;
      select count(*) into anon_sees from storage.objects
        where bucket_id = bucket and name like '%/rls-check-_.txt';
      raise exception 'rls-check-undo';
    exception when raise_exception then
      if sqlerrm <> 'rls-check-undo' then raise; end if;
    end;

    raise exception 'rls-check-undo';  -- roll back the test files
  exception when raise_exception then
    if sqlerrm <> 'rls-check-undo' then raise; end if;
  end;

  -- Preconditions first: without them every check below passes vacuously.
  if seeded is distinct from 2 then
    raise exception 'Storage RLS check (%): expected 2 test files, found %', bucket, seeded;
  end if;
  if not uid_ok then
    raise exception 'Storage RLS check (%): auth.uid() did not resolve to the test user', bucket;
  end if;
  if is_public then
    raise exception 'Storage RLS check (%): the bucket is public, so its files are readable by anyone with the URL', bucket;
  end if;
  -- Never negotiable, whichever model: private, and nothing for the public.
  if anon_sees is distinct from 0 then
    raise exception 'Storage RLS check (%): an anonymous visitor can see % test files', bucket, anon_sees;
  end if;
  -- Nor, in either model, may a member write into another member's folder: a
  -- shared bucket is shared for READING, and uploads stay with whoever may upload.
  if not cross_write_refused then
    raise exception 'Storage RLS check (%): a user could upload into another user''s folder', bucket;
  end if;

  if access_model = 'per-user' then
    if a_sees is distinct from 1 or a_own is distinct from 1 then
      raise exception 'Storage RLS check (%): a user can see % test files, expected only their own', bucket, a_sees;
    end if;
  elsif a_sees is distinct from 2 then
    -- Declaring 'shared' does not silence the check: a bucket whose members cannot
    -- read each other's files is not shared, it is mislabelled per-user.
    raise exception 'Storage RLS check (%): access_model is shared, but a signed-in member '
                    'can see only % of the 2 test files', bucket, a_sees;
  end if;
  raise notice 'Storage RLS check (%): passed', bucket;
end
$check$;
