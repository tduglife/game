-- ============================================================
-- Trillion Dirt - bırakılan eşyalar (drop) tablosu
-- Supabase Dashboard > SQL Editor > New query > yapıştır > Run
-- ============================================================

create table if not exists public.drops (
  id text primary key,
  tool integer not null,
  x double precision not null,
  y double precision not null,
  dropped_by uuid references auth.users(id) on delete set null,
  dropped_name text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists drops_expires_at_idx on public.drops (expires_at);

alter table public.drops enable row level security;

drop policy if exists "drops read" on public.drops;
create policy "drops read" on public.drops
  for select using (true);

drop policy if exists "drops insert" on public.drops;
create policy "drops insert" on public.drops
  for insert to authenticated with check (dropped_by = auth.uid());

drop policy if exists "drops delete" on public.drops;
create policy "drops delete" on public.drops
  for delete to authenticated using (true);

-- Realtime'a ekle (anında drop/pickup yayını için).
do $$
begin
  alter publication supabase_realtime add table public.drops;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
