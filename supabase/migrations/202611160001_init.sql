create extension if not exists pgcrypto with schema extensions;

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table public.devices (
  device_id text primary key check (length(device_id) between 1 and 80),
  device_name text not null check (length(trim(device_name)) between 1 and 120),
  location_name text not null check (length(trim(location_name)) between 1 and 120),
  expected_interval_seconds integer not null default 60 check (expected_interval_seconds between 10 and 3600),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table public.device_credentials (
  device_id text primary key references public.devices(device_id) on delete cascade,
  token_sha256 text not null check (token_sha256 ~ '^[a-f0-9]{64}$'),
  rotated_at timestamptz not null default now()
);

create table public.room_readings (
  id bigint generated always as identity primary key,
  device_id text not null references public.devices(device_id),
  boot_id text not null check (length(boot_id) between 1 and 100),
  sample_index bigint not null check (sample_index >= 0),
  temperature_c numeric not null check (temperature_c between -40 and 80),
  humidity_pct numeric not null check (humidity_pct between 0 and 100),
  mq135_raw smallint not null check (mq135_raw between 0 and 4095),
  ldr_raw smallint not null check (ldr_raw between 0 and 4095),
  recorded_at timestamptz,
  received_at timestamptz not null default now(),
  unique (device_id, boot_id, sample_index)
);
create index room_readings_received_idx on public.room_readings (received_at desc, id desc);
create index room_readings_device_received_idx on public.room_readings (device_id, received_at desc, id desc);

create table public.observation_sessions (
  id bigint generated always as identity primary key,
  device_id text not null references public.devices(device_id),
  start_time timestamptz not null,
  end_time timestamptz not null,
  category text not null check (category in ('ventilation', 'lighting', 'other')),
  condition_label text not null check (length(trim(condition_label)) between 1 and 100),
  description text not null default '' check (length(description) <= 1000),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index observations_device_time_idx on public.observation_sessions (device_id, start_time, end_time);

create or replace function public.reject_conflicting_observation() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.device_id || ':' || new.category, 0));
  if exists (
    select 1 from public.observation_sessions s
    where s.device_id = new.device_id and s.category = new.category
      and s.id is distinct from new.id
      and s.condition_label <> new.condition_label
      and tstzrange(s.start_time, s.end_time, '[)') && tstzrange(new.start_time, new.end_time, '[)')
  ) then
    raise exception 'Observation overlaps a conflicting label in the same category' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger observation_conflict before insert or update on public.observation_sessions
for each row execute function public.reject_conflicting_observation();

alter table public.admin_users enable row level security;
alter table public.devices enable row level security;
alter table public.device_credentials enable row level security;
alter table public.room_readings enable row level security;
alter table public.observation_sessions enable row level security;

create policy admin_self on public.admin_users for select to authenticated using (user_id = (select auth.uid()));
create policy admin_devices_read on public.devices for select to authenticated using ((select public.is_admin()));
create policy admin_readings_read on public.room_readings for select to authenticated using ((select public.is_admin()));
create policy admin_observations_all on public.observation_sessions for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.device_credentials from anon, authenticated;
revoke all on public.admin_users from anon;
grant select on public.admin_users to authenticated;
grant select on public.devices, public.room_readings to authenticated;
grant select, insert, update, delete on public.observation_sessions to authenticated;
grant usage, select on sequence public.observation_sessions_id_seq to authenticated;

-- This RPC is callable only with a backend secret key. It inserts and updates last_seen atomically.
create or replace function public.ingest_device_reading(
  p_device_id text, p_boot_id text, p_sample_index bigint,
  p_temperature_c numeric, p_humidity_pct numeric, p_mq135_raw smallint,
  p_ldr_raw smallint, p_recorded_at timestamptz default null
) returns text language plpgsql security definer set search_path = '' as $$
declare existing public.room_readings%rowtype;
begin
  insert into public.room_readings(device_id, boot_id, sample_index, temperature_c, humidity_pct, mq135_raw, ldr_raw, recorded_at)
  values (p_device_id, p_boot_id, p_sample_index, p_temperature_c, p_humidity_pct, p_mq135_raw, p_ldr_raw, p_recorded_at)
  on conflict (device_id, boot_id, sample_index) do nothing;
  if found then
    update public.devices set last_seen_at = now() where device_id = p_device_id;
    return 'inserted';
  end if;
  select * into existing from public.room_readings
    where device_id = p_device_id and boot_id = p_boot_id and sample_index = p_sample_index;
  if existing.temperature_c = p_temperature_c and existing.humidity_pct = p_humidity_pct
     and existing.mq135_raw = p_mq135_raw and existing.ldr_raw = p_ldr_raw
     and existing.recorded_at is not distinct from p_recorded_at then
    update public.devices set last_seen_at = now() where device_id = p_device_id;
    return 'duplicate';
  end if;
  return 'conflict';
end $$;
revoke all on function public.ingest_device_reading(text,text,bigint,numeric,numeric,smallint,smallint,timestamptz) from public, anon, authenticated;
grant execute on function public.ingest_device_reading(text,text,bigint,numeric,numeric,smallint,smallint,timestamptz) to service_role;

-- Fixed-size bucket averages for charts; always scoped by admin RLS.
create or replace function public.reading_chart(p_device_id text, p_since timestamptz, p_bucket_seconds integer)
returns table(bucket_at timestamptz, temperature_c numeric, humidity_pct numeric, mq135_raw numeric, ldr_raw numeric, reading_count bigint)
language sql stable security invoker set search_path = '' as $$
  select to_timestamp(floor(extract(epoch from received_at) / p_bucket_seconds) * p_bucket_seconds),
    round(avg(temperature_c), 2), round(avg(humidity_pct), 2), round(avg(mq135_raw), 0), round(avg(ldr_raw), 0), count(*)
  from public.room_readings
  where device_id = p_device_id and received_at >= p_since and p_bucket_seconds between 60 and 86400
  group by 1 order by 1
$$;
grant execute on function public.reading_chart(text,timestamptz,integer) to authenticated;

insert into public.devices(device_id, device_name, location_name)
values ('esp32-room-01', 'ESP32 Room 01', 'Ruang penelitian');
