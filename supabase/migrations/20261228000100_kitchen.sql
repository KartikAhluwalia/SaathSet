begin;
create table public.kitchen_entries(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 kind text not null check(kind in ('meal','recipe')),
 body text not null check(char_length(trim(body)) between 1 and 2200)
);
create index kitchen_recent on public.kitchen_entries(owner_id,created_at desc);
alter table public.kitchen_entries enable row level security;
revoke all on public.kitchen_entries from public,anon,authenticated;
grant select,delete,insert(kind,body) on public.kitchen_entries to authenticated;
create policy kitchen_private on public.kitchen_entries for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid());

-- A shared recipe is an independent copy, removed when either party disconnects.
create table public.kitchen_shares(
 pair_id uuid references public.family_pairs(id) on delete cascade,
 sender uuid references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 2200),
 primary key(pair_id,sender)
);
alter table public.kitchen_shares enable row level security;
revoke all on public.kitchen_shares from public,anon,authenticated;
create function public.kitchen_share(connection_id uuid, action_name text, recipe_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); card text;
begin
 if me is null or not exists(select 1 from public.family_pairs where id=connection_id and me in(a,b) for update)
 then raise exception 'Connection required'; end if;
 if action_name='share' then
  select body into card from public.kitchen_entries where id=recipe_id and owner_id=me and kind='recipe';
  if card is null then raise exception 'Choose your own recipe'; end if;
  insert into public.kitchen_shares values(connection_id,me,card)
  on conflict(pair_id,sender) do update set body=excluded.body;
 elsif action_name='remove' then
  delete from public.kitchen_shares where pair_id=connection_id and sender=me;
 elsif action_name is distinct from 'read' then raise exception 'Invalid action';
 end if;
 return (select jsonb_build_object('mine',max(body) filter(where sender=me),'theirs',max(body) filter(where sender<>me))
 from public.kitchen_shares where pair_id=connection_id);
end $$;
revoke all on function public.kitchen_share(uuid,text,uuid) from public,anon;
grant execute on function public.kitchen_share(uuid,text,uuid) to authenticated;
commit;
