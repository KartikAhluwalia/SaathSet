begin;
-- One replaceable note per direction. Disconnect deletes both notes.
create table public.family_notes(
 pair_id uuid references public.family_pairs(id) on delete cascade,
 author uuid references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 240),
 primary key(pair_id,author)
);
create table public.feature_usage(
 person uuid references auth.users(id) on delete cascade,
 feature text,time_slot timestamptz,hits integer,primary key(person,feature)
);
alter table public.family_notes enable row level security;
alter table public.feature_usage enable row level security;
revoke all on public.family_notes,public.feature_usage from public,anon,authenticated;

create function public.family_note(pair uuid, message text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not exists(select 1 from public.family_pairs where id=pair and me in(a,b) for update)
 then raise exception 'Connection required'; end if;
 if message is not null then
  if btrim(message)='' then delete from public.family_notes where pair_id=pair and author=me;
  else
   insert into public.family_notes values(pair,me,btrim(message))
   on conflict(pair_id,author) do update set body=excluded.body;
  end if;
 end if;
 return (select jsonb_build_object('mine',max(body) filter(where author=me),'theirs',max(body) filter(where author<>me))
 from public.family_notes where pair_id=pair);
end $$;
create function public.use_feature(kind text)
returns boolean language plpgsql security definer set search_path='' as $$
declare slot timestamptz:=date_trunc('hour',now()); n integer;
begin
 if auth.uid() is null or kind is null or kind not in ('sheet','note') then return false; end if;
 insert into public.feature_usage as u values(auth.uid(),kind,slot,1)
 on conflict(person,feature) do update set time_slot=slot,hits=case when u.time_slot=slot then u.hits+1 else 1 end
 returning hits into n;
 return n<=case when kind='sheet' then 5 else 40 end;
end $$;
revoke all on function public.family_note(uuid,text), public.use_feature(text) from public,anon;
grant execute on function public.family_note(uuid,text), public.use_feature(text) to authenticated;
commit;
