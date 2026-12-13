-- Safe to repeat. Only newly inserted slots get demo bookings.
with fresh as (
 insert into public.slots(gym,starts,remaining)
 select gym, ((now() at time zone 'Asia/Kolkata')::date + d + t::time) at time zone 'Asia/Kolkata',
 case when t='17:30' then 1 else 2+(d%3) end
 from unnest(array['forge','peak']) gym cross join generate_series(0,20) d
 cross join unnest(array['06:00','07:30','09:00','10:30','12:00','14:00','16:00','17:30','18:30','19:30','20:30','21:30']) t
 on conflict do nothing returning *
)
insert into public.bookings(slot,alias,status)
select id, (case gym when 'forge' then 'Blue ' else 'Red ' end) || animal, state
from fresh join (values ('06:00','Fox','Attended'),('09:00','Otter','Follow-up'),('12:00','Finch','Booked'),('18:30','Panda','Booked'),('20:30','Lynx','Booked')) as a(h,animal,state)
on to_char(starts at time zone 'Asia/Kolkata','HH24:MI')=h
where starts<now()+interval '2 days';
