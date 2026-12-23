-- A profile is the public identity inside the signed-in club. Email stays in auth.
create table public.sr_pilots (
 id uuid primary key default auth.uid() references auth.users on delete cascade,
 name text not null check (name ~ '^[A-Za-z0-9_-]{3,18}$'),
 clan text check (clan ~ '^[A-Z0-9]{2,6}$')
);
create unique index sr_names on public.sr_pilots(lower(name));
create index sr_clans on public.sr_pilots(clan);
create table public.sr_saves (
 id uuid primary key default auth.uid() references public.sr_pilots on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=6000000),
 revision uuid not null default gen_random_uuid(),
 saved_at timestamptz not null default now()
);
create table public.sr_friends (
 sender uuid default auth.uid() references public.sr_pilots on delete cascade,
 recipient uuid references public.sr_pilots on delete cascade,
 accepted boolean not null default false,
 primary key(sender,recipient), check(sender<>recipient)
);
create unique index sr_pairs on public.sr_friends(least(sender,recipient),greatest(sender,recipient));
create index sr_incoming on public.sr_friends(recipient);
create table public.sr_invites (
 sender uuid default auth.uid() references public.sr_pilots on delete cascade,
 recipient uuid references public.sr_pilots on delete cascade,
 code text not null check(code ~ '^[A-Z2-9]{6}$'),
 sent_at timestamptz not null default now(),
 primary key(sender,recipient)
);
create index sr_inbox on public.sr_invites(recipient);
create table public.sr_routes (
 id uuid primary key default gen_random_uuid(),
 pilot uuid not null default auth.uid() references public.sr_pilots on delete cascade,
 title text not null check (char_length(trim(title)) between 3 and 32),
 code text not null check (length(code)<=150 and code ~ '^SR4-[0-9]{1,2}-[0-9]{1,6}-[0-9A-V]{1,90}-[0-9A-Z]{3}$'),
 created_at timestamptz not null default now(),
 unique(pilot,code)
);
create index sr_recent on public.sr_routes(created_at desc);
create table public.sr_likes (
 route uuid references public.sr_routes on delete cascade,
 pilot uuid default auth.uid() references public.sr_pilots on delete cascade,
 primary key(route,pilot)
);
create index sr_fans on public.sr_likes(pilot);
-- Community championship is deliberately separate from verified server records.
create table public.sr_times (
 pilot uuid default auth.uid() references public.sr_pilots on delete cascade,
 season integer not null,
 leg smallint not null check(leg between 0 and 2),
 ms integer not null check(ms between 5000 and 3599999),
 primary key(pilot,season,leg)
);
create index sr_week on public.sr_times(season,leg,ms);
do $$
declare t text;
begin
 foreach t in array array['sr_pilots','sr_friends','sr_invites','sr_routes','sr_likes','sr_times','sr_saves'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
grant insert(name),update(name,clan),delete on public.sr_pilots to authenticated;
create policy directory on public.sr_pilots for select to authenticated using(true);
create policy register on public.sr_pilots for insert to authenticated with check(id=(select auth.uid()));
create policy manage on public.sr_pilots for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy unregister on public.sr_pilots for delete to authenticated using(id=(select auth.uid()));
grant insert(payload),update(payload),delete on public.sr_saves to authenticated;
create policy private_save on public.sr_saves for all to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
grant insert(recipient),update(accepted),delete on public.sr_friends to authenticated;
create policy contacts on public.sr_friends for select to authenticated using((select auth.uid()) in(sender,recipient));
create policy request on public.sr_friends for insert to authenticated with check(sender=(select auth.uid()) and not accepted);
create policy accept_request on public.sr_friends for update to authenticated using(recipient=(select auth.uid())) with check(recipient=(select auth.uid()) and accepted);
create policy detach on public.sr_friends for delete to authenticated using((select auth.uid()) in(sender,recipient));
grant insert(recipient,code),update(code,recipient),delete on public.sr_invites to authenticated;
create policy mailbox on public.sr_invites for select to authenticated using((select auth.uid()) in(sender,recipient));
create policy invite on public.sr_invites for insert to authenticated with check(sender=(select auth.uid()) and exists(select 1 from public.sr_friends f where f.accepted and sr_invites.recipient in(f.sender,f.recipient) and sr_invites.recipient<>sr_invites.sender));
create policy reinvite on public.sr_invites for update to authenticated using(sender=(select auth.uid())) with check(sender=(select auth.uid()) and exists(select 1 from public.sr_friends f where f.accepted and sr_invites.recipient in(f.sender,f.recipient) and sr_invites.recipient<>sr_invites.sender));
create policy dismiss on public.sr_invites for delete to authenticated using((select auth.uid()) in(sender,recipient));
grant insert(title,code),delete on public.sr_routes to authenticated;
grant insert(route),delete on public.sr_likes to authenticated;
grant insert(season,leg,ms),update(ms,leg,season) on public.sr_times to authenticated;
create policy discover on public.sr_routes for select to authenticated using(true);
create policy publish on public.sr_routes for insert to authenticated with check(pilot=(select auth.uid()));
create policy withdraw on public.sr_routes for delete to authenticated using(pilot=(select auth.uid()));
create policy reactions on public.sr_likes for select to authenticated using(true);
create policy like_route on public.sr_likes for insert to authenticated with check(pilot=(select auth.uid()));
create policy unlike_route on public.sr_likes for delete to authenticated using(pilot=(select auth.uid()));
create policy standings on public.sr_times for select to authenticated using(true);
create policy enter_week on public.sr_times for insert to authenticated with check(pilot=(select auth.uid()) and season=floor((extract(epoch from now())-345600)/604800));
create policy improve on public.sr_times for update to authenticated using(pilot=(select auth.uid())) with check(pilot=(select auth.uid()) and season=floor((extract(epoch from now())-345600)/604800));
create function public.sr_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='sr_saves' then new.revision=gen_random_uuid(); new.saved_at=now();
 elsif tg_table_name='sr_invites' then new.sent_at=now();
 elsif tg_table_name='sr_times' then
   if new.season<>old.season or new.leg<>old.leg or new.ms>=old.ms then return null; end if;
 end if;
 return new;
end $$;
revoke execute on function public.sr_stamp() from public,anon,authenticated;
create trigger revision before update on public.sr_saves for each row execute function public.sr_stamp();
create trigger resend before update on public.sr_invites for each row execute function public.sr_stamp();
create trigger best before update on public.sr_times for each row execute function public.sr_stamp();
alter publication supabase_realtime add table public.sr_invites, public.sr_friends;
