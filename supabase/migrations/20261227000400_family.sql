begin;
create table public.family_codes (
 owner_id uuid primary key references auth.users on delete cascade,
 code uuid unique not null default gen_random_uuid(),
 expires timestamptz not null default now()+interval '15 minutes'
);
create table public.family_pairs (
 id uuid primary key default gen_random_uuid(),
 a uuid not null references auth.users on delete cascade,
 b uuid not null references auth.users on delete cascade,
 check(a<b), unique(a,b)
);
alter table public.family_codes enable row level security;
alter table public.family_pairs enable row level security;
revoke all on public.family_codes, public.family_pairs from public,anon,authenticated;

create function public.family_action(op text, token uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 partner uuid;
 first_day date:=date_trunc('week',now() at time zone 'Asia/Kolkata')::date;
 result jsonb;
begin
 if me is null then raise exception 'Sign in required'; end if;
 if op='invite' then
  insert into public.family_codes(owner_id) values(me)
  on conflict(owner_id) do update set code=excluded.code,expires=excluded.expires;
 elsif op='cancel' then
  delete from public.family_codes where owner_id=me;
 elsif op='join' then
  delete from public.family_codes where code=token and expires>now() and owner_id<>me
  returning owner_id into partner;
  if partner is null then raise exception 'Invalid invite'; end if;
  insert into public.family_pairs(a,b) values(least(me,partner),greatest(me,partner))
  on conflict(a,b) do nothing;
 elsif op='leave' then
  delete from public.family_pairs where id=token and me in (a,b);
  delete from public.family_codes where owner_id=me;
 elsif op is distinct from 'list' then raise exception 'Unknown action';
 end if;
 select jsonb_build_object('code',(select code from public.family_codes where owner_id=me and expires>now()),
 'members',coalesce(jsonb_agg(jsonb_build_object('id',pair.id,'name',coalesce(nullif(p.name,''),'Family member'),
 'goal',p.goal,'target',p.days,'days',(select count(*) from public.workout_sessions s
 where s.user_id=pair.other_id and s.workout_date between first_day and (now() at time zone 'Asia/Kolkata')::date
 and (cardinality(s.completed)=s.target or case when jsonb_typeof(s.routine->'entries')='array'
 and jsonb_typeof(s.routine->'names')='array' and s.routine->>'sets' ~ '^[1-9]$'
 then jsonb_array_length(s.routine->'entries')>0 and jsonb_array_length(s.routine->'entries')=jsonb_array_length(s.routine->'names')*(s.routine->>'sets')::int else false end)
 )) order by pair.id),'[]'::jsonb)) into result
 from (select id,case when a=me then b else a end other_id from public.family_pairs where me in(a,b)) pair
 left join public.profiles p on p.user_id=pair.other_id;
 return result;
end $$;
revoke all on function public.family_action(text,uuid) from public,anon;
grant execute on function public.family_action(text,uuid) to authenticated;
commit;
