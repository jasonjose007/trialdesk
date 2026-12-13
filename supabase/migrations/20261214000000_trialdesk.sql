create table public.staff (
 user_id uuid primary key references auth.users on delete cascade,
 gym text not null check(gym in ('forge','peak'))
);
create table public.slots (
 id uuid primary key default gen_random_uuid(),
 gym text not null check(gym in ('forge','peak')),
 starts timestamptz not null,
 remaining integer not null check(remaining >= 0),
 unique(gym,starts)
);
create table public.bookings (
 ref uuid primary key default gen_random_uuid(),
 slot uuid not null references public.slots,
 alias text not null check(char_length(alias) between 2 and 40),
 status text not null default 'Booked' check(status in ('Booked','Attended','No-show','Follow-up'))
);
create index on public.bookings(slot);
alter table public.staff enable row level security;
alter table public.slots enable row level security;
alter table public.bookings enable row level security;
revoke all on public.staff,public.slots,public.bookings from anon,authenticated,public;
grant select on public.staff,public.slots,public.bookings to authenticated;
grant update(status) on public.bookings to authenticated;
grant insert,update,select on public.staff to service_role;
create policy self on public.staff for select to authenticated using(user_id=(select auth.uid()));
create policy own_slots on public.slots for select to authenticated using(gym=(select gym from public.staff));
create policy own_bookings on public.bookings for all to authenticated
 using(slot in (select id from public.slots)) with check(slot in (select id from public.slots));

create function public.available(p_gym text)
returns table(id uuid, starts timestamptz, remaining integer)
language sql security definer set search_path='' as $$
 select id,starts,remaining from public.slots where gym=p_gym and remaining>0 and starts>now() order by starts
$$;
revoke all on function public.available(text) from public,anon,authenticated;
grant execute on function public.available(text) to anon,authenticated;

create function public.reserve(p_gym text,p_slot uuid,p_alias text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 update public.slots set remaining=remaining-1
 where gym=p_gym and id=p_slot and remaining>0 and starts>clock_timestamp();
 if not found then return null; end if;
 insert into public.bookings(slot,alias) values(p_slot,p_alias) returning ref into ticket;
 return ticket;
end $$;
revoke all on function public.reserve(text,uuid,text) from public,anon,authenticated;
grant execute on function public.reserve(text,uuid,text) to service_role;
