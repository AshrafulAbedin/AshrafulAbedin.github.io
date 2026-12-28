create or replace function private.check_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare f public.families; g public.groups; first_due date;
begin
  select * into f from public.families where id=new.family_id and group_id=new.group_id for update;
  if not found then raise exception 'FAMILY_INVALID'; end if;
  select * into g from public.groups where id=new.group_id;
  if new.month < greatest(f.start_month,g.tracking_start) then raise exception 'BEFORE_START'; end if;
  if f.archived_at is not null and new.month > date_trunc('month',f.archived_at)::date then raise exception 'FAMILY_ARCHIVED'; end if;
  if new.month > (date_trunc('month',now() at time zone 'Asia/Dhaka') + interval '24 months')::date or new.paid_on > (now() at time zone 'Asia/Dhaka')::date then raise exception 'FUTURE_PAYMENT'; end if;
  if new.status='paid' then
    select d::date into first_due from generate_series(greatest(f.start_month,g.tracking_start)::timestamp,(new.month-interval '1 month')::timestamp,interval '1 month') d
    where not exists(select 1 from public.payments p where p.family_id=f.id and p.month=d::date and p.status='paid') order by d limit 1;
    if first_due is not null then raise exception 'OVERDUE_FIRST: %',first_due; end if;
  elsif exists(select 1 from public.payments where family_id=f.id and month>new.month and status='paid') then
    raise exception 'LATER_PAYMENT_EXISTS';
  end if;
  return new;
end; $$;
