-- Short-lived rate counters. Neither the address nor a login code is stored here.
create table public.sr_registration_limits (
 bucket text primary key, started timestamptz not null, hits integer not null
);
alter table public.sr_registration_limits enable row level security;
revoke all on public.sr_registration_limits from public,anon,authenticated;
grant select,insert,update,delete on public.sr_registration_limits to service_role;
create policy service_only on public.sr_registration_limits for all to service_role using(true) with check(true);

create function public.sr_allow_registration(source text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare
  n integer;
  b text;
begin
  if source is null or length(source)>128 then return false; end if;
  delete from public.sr_registration_limits where started<now()-interval '20 minutes';
  foreach b in array array['client-'||source,'overall'] loop
    insert into public.sr_registration_limits as l (bucket,started,hits) values (b,now(),1)
    on conflict(bucket) do update set
      hits=case when l.started<now()-interval '10 minutes' then 1 else l.hits+1 end,
      started=case when l.started<now()-interval '10 minutes' then now() else l.started end
    returning hits into n;
    if n> (case when b='overall' then 250 else 16 end) then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function public.sr_allow_registration(text) from public,anon,authenticated;
grant execute on function public.sr_allow_registration(text) to service_role;
