-- ============================================================
-- Trillion Dirt - world_blocks tablosunu Realtime'a ekle
-- Supabase Dashboard > SQL Editor > New query > yapıştır > Run
-- Bu sayede kırılan bloklar DB'den anında (push) senkronlanır.
-- Çalıştırmasan da oyun 3 saniyelik polling ile senkron kalır.
-- ============================================================

do $$
begin
  alter publication supabase_realtime add table public.world_blocks;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
