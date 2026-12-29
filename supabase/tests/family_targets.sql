-- Run on a disposable local database after migrations.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
set local role authenticated;
do $$
declare
 a text:='00000000-0000-4000-8000-000000000001';
 b text:='00000000-0000-4000-8000-000000000002';
 invite uuid;
 pair uuid;
 recipe uuid;
begin
 perform set_config('request.jwt.claim.sub',a,true);
 insert into public.workout_sessions(workout_date,active,routine)
 values ((now() at time zone 'Asia/Kolkata')::date,'bench',
 '{"names":["Bodyweight squat","Glute bridge"],"sets":1,"targets":[{"sets":1,"reps":8},{"sets":2,"reps":10}],"entries":[{"reps":8},{"reps":10}]}');
 insert into public.kitchen_entries(kind,body) values ('recipe','Mint curd') returning id into recipe;
 invite:=(public.family_action('invite')->>'code')::uuid;
 perform set_config('request.jwt.claim.sub',b,true);
 pair:=(public.family_action('join',invite)#>>'{members,0,id}')::uuid;
 if pair is null or exists(select from public.kitchen_entries) then raise exception 'Membership or isolation failed'; end if;
 perform public.family_note(pair,'Keep going');
 if public.family_action('list')#>>'{members,0,days}' is distinct from '0' then raise exception 'Partial workout counted'; end if;
 perform set_config('request.jwt.claim.sub',a,true);
 if public.family_note(pair)->>'theirs' is distinct from 'Keep going' then raise exception 'Missing note'; end if;
 perform public.kitchen_share(pair,'share',recipe);
 update public.workout_sessions set routine=jsonb_insert(routine,'{entries,2}','{"reps":10}');
 perform set_config('request.jwt.claim.sub',b,true);
 if public.kitchen_share(pair,'read')->>'theirs' is distinct from 'Mint curd' then raise exception 'Missing recipe'; end if;
 if public.family_action('list')#>>'{members,0,days}' is distinct from '1' then raise exception 'Completed workout missing'; end if;
 perform public.family_action('leave',pair);
 perform set_config('request.jwt.claim.sub',a,true);
 if public.family_action('list')->'members' is distinct from '[]'::jsonb then raise exception 'Disconnect failed'; end if;
end $$;
rollback;
