begin;
alter table public.workout_sessions add column if not exists routine jsonb;
commit;
select column_name, data_type from information_schema.columns
where table_schema='public' and table_name='workout_sessions' and column_name='routine';
