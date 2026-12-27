-- SaathSet 012. Run this entire file once in the new project's SQL Editor.
-- Existing tables with these names cause an error rather than being overwritten.
begin;

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade deferrable initially immediate,
  name text not null default '' check (char_length(name) <= 32),
  goal text not null check (goal in ('Build strength','Build muscle','Stay active','Build endurance')),
  days smallint not null check (days between 1 and 7),
  minutes smallint not null check (minutes between 1 and 240),
  language text not null check (language in ('en-IN','hi-IN','kn-IN')),
  tone text not null check (tone in ('buddy','calm')),
  city text not null default 'Bengaluru' check (city in ('Bengaluru','Delhi','Text only'))
);

-- Keep the current app's one session per local calendar day and ordered set log.
create table public.workout_sessions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade deferrable initially immediate,
  workout_date date not null,
  active text not null check (active in ('bench','floor')),
  target smallint not null default 3 check (target between 1 and 3),
  completed text[] not null default '{}',
  primary key (user_id, workout_date),
  check (cardinality(completed) <= target and
    (cardinality(completed)=0 or array_ndims(completed)=1) and
    completed <@ array['bench','floor']::text[])
);

alter table public.profiles enable row level security;
alter table public.workout_sessions enable row level security;
revoke all on public.profiles, public.workout_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.workout_sessions to authenticated;

create policy own_profile on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_sessions on public.workout_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Simulate two signed-in users without creating real accounts.
-- Roll back every test row and role change before committing the schema.
savepoint access_test;
set constraints all deferred;
set local role authenticated;
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  insert into public.profiles(goal,days,minutes,language,tone) values ('Stay active',3,20,'hi-IN','calm');
  insert into public.workout_sessions(workout_date,active,completed) values (current_date,'floor',array['bench','floor']);
  if not exists(select 1 from public.profiles where user_id=a) or
     not exists(select 1 from public.workout_sessions where user_id=a) then
    raise exception 'Owner read failed';
  end if;
  perform set_config('request.jwt.claim.sub', b::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  if auth.uid() is distinct from b or exists(select 1 from public.profiles) or exists(select 1 from public.workout_sessions) then
    raise exception 'Account isolation failed';
  end if;
  update public.profiles set days=1 where user_id=a;
  if found then raise exception 'Cross-account update allowed'; end if;
  delete from public.workout_sessions where user_id=a;
  if found then raise exception 'Cross-account delete allowed'; end if;
  begin
    insert into public.workout_sessions(user_id,workout_date,active) values (a,current_date-1,'bench');
    raise exception 'Cross-account insert allowed';
  exception when insufficient_privilege then null;
  end;
end
$test$;
rollback to savepoint access_test;
commit;
select 'SaathSet ready' as result,
  (select count(*) from public.profiles) as profiles,
  (select count(*) from public.workout_sessions) as sessions;
