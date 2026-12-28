-- Slip box storage. Paste this into Supabase → SQL Editor → Run. Safe to run twice.
-- Visitors can only drop slips in. They can't read, change or delete any.
-- Read yours in Supabase → Table Editor → slips.

create table if not exists public.slips (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  message    text not null check (char_length(btrim(message)) between 1 and 1000)
);

alter table public.slips enable row level security;
revoke all on public.slips from anon, authenticated;
grant insert (name, message) on public.slips to anon;

drop policy if exists "anyone can drop a slip" on public.slips;
create policy "anyone can drop a slip" on public.slips for insert to anon with check (true);

-- Flood guard: at most 30 slips in any 10 minutes, across everyone.
create or replace function public.slips_flood_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.slips where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'The slip box is full right now. Try again in a few minutes.';
  end if;
  return new;
end; $$;
revoke all on function public.slips_flood_guard() from public, anon, authenticated;

drop trigger if exists slips_flood_guard on public.slips;
create trigger slips_flood_guard before insert on public.slips
  for each row execute function public.slips_flood_guard();
