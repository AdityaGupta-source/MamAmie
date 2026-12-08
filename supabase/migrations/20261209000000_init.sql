-- MamAmie on Supabase: synced records, private Vault files and AI usage limits.
-- Accounts live in Supabase Auth (auth.users); deleting a user cascades to every table here.

---------------------------------------------------------------------------------------------------
-- Sync
---------------------------------------------------------------------------------------------------

-- One row per app record (journal entry, dose log, ...) or singleton document.
-- `data` is `json`, not `jsonb`, on purpose: the app compares hashes of the JSON text, so key order
-- must come back exactly as it was sent.
create table public.sync_records (
  user_id            uuid    not null references auth.users (id) on delete cascade,
  collection         text    not null,
  record_id          text    not null check (char_length(record_id) between 1 and 200),
  data               json    not null,
  client_modified_at bigint  not null check (client_modified_at >= 0),
  deleted            boolean not null default false,
  server_version     bigint  not null,
  primary key (user_id, collection, record_id)
);
create unique index sync_records_cursor on public.sync_records (user_id, server_version);

-- Per-user counter that hands out server_version (the pull cursor).
create table public.sync_state (
  user_id      uuid   primary key references auth.users (id) on delete cascade,
  sync_version bigint not null default 0
);

alter table public.sync_records enable row level security;
alter table public.sync_state enable row level security;

-- Signed-in users may read their own records. All writes go through sync_push().
revoke all on table public.sync_records, public.sync_state from anon, authenticated;
grant select on table public.sync_records to authenticated;

create policy "read own records" on public.sync_records
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Applies a batch of changes. Last write wins on modifiedAt; a stale change is returned in
-- `conflicts` with the server copy.
create function public.sync_push(changes json)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid      uuid := auth.uid();
  version  bigint;
  item     json;
  col      text;
  rid      text;
  modified bigint;
  is_gone  boolean;
  payload  json;
  existing public.sync_records%rowtype;
  accepted  json[] := '{}';
  conflicts json[] := '{}';
begin
  if uid is null then
    raise exception 'Please sign in.' using errcode = '28000';
  end if;
  if json_typeof(changes) is distinct from 'array' or json_array_length(changes) > 500 then
    raise exception 'changes must be an array of at most 500 items' using errcode = '22023';
  end if;

  -- Row lock: two devices syncing at once take turns, so version numbers are never shared or skipped
  -- past by a reader.
  insert into public.sync_state (user_id) values (uid) on conflict (user_id) do nothing;
  select s.sync_version into version from public.sync_state s where s.user_id = uid for update;

  for item in select * from json_array_elements(changes) loop
    col      := item ->> 'collection';
    rid      := item ->> 'id';
    modified := (item ->> 'modifiedAt')::bigint;
    is_gone  := coalesce((item ->> 'deleted')::boolean, false);
    payload  := case when is_gone then '{}'::json else item -> 'data' end;

    if col is null or col not in ('entries', 'medicationSchedules', 'doseLogs', 'kickSessions',
                                  'contractions', 'documents', 'meals', 'readings') then
      raise exception 'unknown collection' using errcode = '22023';
    end if;
    if payload is null or json_typeof(payload) <> 'object' or octet_length(payload::text) > 262144 then
      raise exception 'record is missing data or is too large' using errcode = '22023';
    end if;

    select * into existing from public.sync_records r
      where r.user_id = uid and r.collection = col and r.record_id = rid;

    if found and existing.client_modified_at > modified then
      conflicts := conflicts || json_build_object(
        'collection', existing.collection, 'id', existing.record_id,
        'modifiedAt', existing.client_modified_at, 'deleted', existing.deleted,
        'data', case when existing.deleted then null else existing.data end,
        'version', existing.server_version);
      continue;
    end if;

    version := version + 1;
    insert into public.sync_records as r
      (user_id, collection, record_id, data, client_modified_at, deleted, server_version)
    values (uid, col, rid, payload, modified, is_gone, version)
    on conflict (user_id, collection, record_id) do update
      set data = excluded.data,
          client_modified_at = excluded.client_modified_at,
          deleted = excluded.deleted,
          server_version = excluded.server_version;
    accepted := accepted || to_json(col || '/' || rid);
  end loop;

  -- Storage cap per account.
  if (select count(*) from public.sync_records r where r.user_id = uid) > 20000 then
    raise exception 'This account has reached its backup limit.' using errcode = '54000';
  end if;

  update public.sync_state s set sync_version = version where s.user_id = uid;
  return json_build_object('accepted', array_to_json(accepted), 'conflicts', array_to_json(conflicts), 'cursor', version);
end;
$$;

revoke all on function public.sync_push(json) from public, anon;
grant execute on function public.sync_push(json) to authenticated;

---------------------------------------------------------------------------------------------------
-- Vault files: private bucket, one folder per user (<user id>/<file>)
---------------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vault', 'vault', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

-- Caps each account at 300 files. A function, because a policy cannot query its own table.
create function public.vault_has_room()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 300 from storage.objects o
  where o.bucket_id = 'vault' and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;
revoke all on function public.vault_has_room() from public, anon;
grant execute on function public.vault_has_room() to authenticated;

create policy "vault: read own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "vault: add own files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.vault_has_room()
  );

create policy "vault: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = (select auth.uid())::text);

---------------------------------------------------------------------------------------------------
-- AI usage limits, so one account cannot run up the AI bill
---------------------------------------------------------------------------------------------------

create table public.ai_usage (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  minute_start timestamptz not null default now(),
  minute_count integer     not null default 0,
  day          date        not null default current_date,
  day_count    integer     not null default 0
);
alter table public.ai_usage enable row level security;
revoke all on table public.ai_usage from anon, authenticated;

-- Counts one AI request for the caller. False when over 20 a minute or 200 a day.
create function public.consume_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  u   public.ai_usage%rowtype;
begin
  if uid is null then return false; end if;
  insert into public.ai_usage (user_id) values (uid) on conflict (user_id) do nothing;
  select * into u from public.ai_usage a where a.user_id = uid for update;

  if u.minute_start < now() - interval '1 minute' then
    u.minute_start := now();
    u.minute_count := 0;
  end if;
  if u.day < current_date then
    u.day := current_date;
    u.day_count := 0;
  end if;
  if u.minute_count >= 20 or u.day_count >= 200 then return false; end if;

  update public.ai_usage a
    set minute_start = u.minute_start, minute_count = u.minute_count + 1,
        day = u.day, day_count = u.day_count + 1
    where a.user_id = uid;
  return true;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
