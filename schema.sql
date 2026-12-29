-- ============================================================
-- Trillion Dirt - Supabase SQL Editor kurulumu
-- Supabase Dashboard > SQL Editor > New query > bu dosyayı yapıştır > Run
-- ============================================================

-- 1) Profiller: kullanıcı adı burada tutulur.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now()
);

-- 2) Oyun kaydı: dünya (kırılan bloklar), konum, envanter.
create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3) Rastgele kullanıcı adı: GreenCrab37 gibi.
create or replace function public.random_username()
returns text
language plpgsql
volatile
as $$
declare
  adj text[] := array['Green','Blue','Red','Fast','Lucky','Crazy','Tiny','Mega','Dark','Sunny','Wild','Brave','Silent','Happy','Cool','Swift','Golden','Silver','Snowy','Neon'];
  animal text[] := array['Crab','Fox','Owl','Bear','Wolf','Cat','Dog','Frog','Duck','Bee','Panda','Tiger','Shark','Mole','Sloth','Otter','Hawk','Lynx','Koala','Rabbit'];
  candidate text;
  tries int := 0;
begin
  loop
    candidate := adj[1 + floor(random() * array_length(adj, 1))::int]
              || animal[1 + floor(random() * array_length(animal, 1))::int]
              || (10 + floor(random() * 90))::int;
    exit when not exists (select 1 from public.profiles where username = candidate);
    tries := tries + 1;
    if tries >= 40 then
      candidate := candidate || (100 + floor(random() * 900))::int;
      exit;
    end if;
  end loop;
  return candidate;
end;
$$;

-- 4) Yeni anonim kullanıcı oluşunca otomatik profil aç.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, public.random_username())
  on conflict (id) do nothing;
  return new;
exception when unique_violation then
  insert into public.profiles (id, username)
  values (new.id, public.random_username() || substr(md5(random()::text), 1, 3))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 5) RLS (Row Level Security)
alter table public.profiles enable row level security;
alter table public.saves enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select using (true);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "saves read own" on public.saves;
create policy "saves read own" on public.saves
  for select using (auth.uid() = user_id);

drop policy if exists "saves insert own" on public.saves;
create policy "saves insert own" on public.saves
  for insert with check (auth.uid() = user_id);

drop policy if exists "saves update own" on public.saves;
create policy "saves update own" on public.saves
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 6) İleride ortak dünya / multiplayer için hazır tablo.
create table if not exists public.world_blocks (
  x integer not null,
  y integer not null,
  broken_by uuid references auth.users(id) on delete set null,
  broken_at timestamptz not null default now(),
  primary key (x, y)
);

alter table public.world_blocks enable row level security;

drop policy if exists "world blocks read" on public.world_blocks;
create policy "world blocks read" on public.world_blocks
  for select using (true);

drop policy if exists "world blocks insert" on public.world_blocks;
create policy "world blocks insert" on public.world_blocks
  for insert to authenticated with check (broken_by = auth.uid());

-- 7) Realtime: kırılan blokları anında yayınla (opsiyonel, polling zaten var).
do $$
begin
  alter publication supabase_realtime add table public.world_blocks;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- 8) Bırakılan eşyalar (5 dakika sonra kaybolur).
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

do $$
begin
  alter publication supabase_realtime add table public.drops;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;