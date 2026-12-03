-- Run against a disposable local Supabase database with psql -v ON_ERROR_STOP=1.
-- Everything is rolled back after assertions.
begin;
insert into auth.users(id, email, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'admin-test@example.com', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'reader-test@example.com', 'authenticated', 'authenticated');
insert into public.admin_users(user_id, email) values
  ('11111111-1111-4111-8111-111111111111', 'admin-test@example.com');

set local role anon;
do $$ begin
  begin
    if (select count(*) from public.devices) <> 0 then raise exception 'anon can read devices'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    if (select count(*) from public.room_readings) <> 0 then raise exception 'anon can read readings'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$ begin
  if (select count(*) from public.devices) <> 0 then raise exception 'non-admin can read devices'; end if;
  if (select count(*) from public.room_readings) <> 0 then raise exception 'non-admin can read readings'; end if;
  begin
    insert into public.observation_sessions(device_id, start_time, end_time, category, condition_label)
    values ('esp32-room-01', now(), now() + interval '1 hour', 'lighting', 'Lampu menyala');
    raise exception 'non-admin can write observations';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$ begin
  if (select count(*) from public.devices) <> 1 then raise exception 'admin cannot read devices'; end if;
  begin
    insert into public.room_readings(device_id, boot_id, sample_index, temperature_c, humidity_pct, mq135_raw, ldr_raw)
    values ('esp32-room-01', 'forbidden', 1, 28, 70, 100, 200);
    raise exception 'admin inserted reading without ingestion';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ingest_device_reading('esp32-room-01', 'forbidden', 1::bigint, 28, 70, 100::smallint, 200::smallint, null);
    raise exception 'admin called ingestion RPC';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.observation_sessions(device_id, start_time, end_time, category, condition_label)
values ('esp32-room-01', '2026-11-16T00:00:00Z', '2026-11-16T01:00:00Z', 'lighting', 'Lampu menyala');
do $$ begin
  begin
    insert into public.observation_sessions(device_id, start_time, end_time, category, condition_label)
    values ('esp32-room-01', '2026-11-16T00:30:00Z', '2026-11-16T01:30:00Z', 'lighting', 'Lampu mati');
    raise exception 'conflicting observation was accepted';
  exception when check_violation then null;
  end;
end $$;
reset role;

set local role service_role;
do $$ declare result text; begin
  result := public.ingest_device_reading('esp32-room-01', 'test-boot', 1::bigint, 28.4, 72.1, 1840::smallint, 2560::smallint, null);
  if result <> 'inserted' then raise exception 'initial insert failed'; end if;
  result := public.ingest_device_reading('esp32-room-01', 'test-boot', 1::bigint, 28.4, 72.1, 1840::smallint, 2560::smallint, null);
  if result <> 'duplicate' then raise exception 'idempotent retry failed'; end if;
  result := public.ingest_device_reading('esp32-room-01', 'test-boot', 1::bigint, 29, 72.1, 1840::smallint, 2560::smallint, null);
  if result <> 'conflict' then raise exception 'conflict detection failed'; end if;
  if (select count(*) from public.room_readings where boot_id = 'test-boot') <> 1 then raise exception 'duplicate inserted'; end if;
end $$;
reset role;
rollback;
