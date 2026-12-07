create extension if not exists pgcrypto;

create table if not exists public.coaching_entries (
  id uuid primary key default gen_random_uuid(),
  coaching_date date not null,
  depo text not null check (char_length(trim(depo)) between 1 and 120),
  coaching_type text check (coaching_type in ('BH', 'SAC', 'Salesman')),
  bh_name text,
  sac_name text,
  sac_id text,
  sac_type text,
  salesman_name text,
  salesman_id text,
  salesman_type text,
  outlet_name text not null check (char_length(trim(outlet_name)) between 1 and 160),
  outlet_code text,
  outlet_type text,
  target numeric(18,2) not null check (target >= 0),
  start_selling time not null,
  indicators jsonb not null,
  notes text,
  created_at timestamptz not null default now(),
  constraint coaching_entries_indicators_object check (jsonb_typeof(indicators) = 'object')
);

create index if not exists coaching_entries_coaching_date_idx
  on public.coaching_entries (coaching_date desc);
create index if not exists coaching_entries_depo_idx
  on public.coaching_entries (depo);
create index if not exists coaching_entries_type_date_idx
  on public.coaching_entries (coaching_type, coaching_date desc);

alter table public.coaching_entries enable row level security;

-- Anonymous form submission is enabled for the current public form.
-- Add CAPTCHA/rate limiting before exposing the form broadly.
drop policy if exists "Allow public coaching submissions" on public.coaching_entries;
create policy "Allow public coaching submissions"
  on public.coaching_entries
  for insert to anon
  with check (
    char_length(trim(depo)) > 0
    and char_length(trim(outlet_name)) > 0
    and target >= 0
  );

-- Management access is restricted to authenticated accounts.
-- Disable public sign-ups and create admin accounts through Supabase Auth.
drop policy if exists "Authenticated users can read coaching entries" on public.coaching_entries;
create policy "Authenticated users can read coaching entries"
  on public.coaching_entries
  for select to authenticated
  using (true);

drop policy if exists "Authenticated users can insert coaching entries" on public.coaching_entries;
create policy "Authenticated users can insert coaching entries"
  on public.coaching_entries
  for insert to authenticated
  with check (true);

drop policy if exists "Authenticated users can update coaching entries" on public.coaching_entries;
create policy "Authenticated users can update coaching entries"
  on public.coaching_entries
  for update to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete coaching entries" on public.coaching_entries;
create policy "Authenticated users can delete coaching entries"
  on public.coaching_entries
  for delete to authenticated
  using (true);

grant insert on public.coaching_entries to anon;
grant select, insert, update, delete on public.coaching_entries to authenticated;
