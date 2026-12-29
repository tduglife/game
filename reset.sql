-- ============================================================
-- Trillion Dirt - TAM SIFIRLAMA (dünya + kayıtlar + isimler)
-- Supabase Dashboard > SQL Editor > New query > yapıştır > Run
-- Sonra oyuncular sayfayı yenilesin (Ctrl+F5).
-- ============================================================

truncate table public.world_blocks, public.saves, public.profiles, public.drops restart identity cascade;

-- Not: auth.users (anonim hesaplar) silinmez. Oyun ilk açılışta
-- yeni profil + rastgele isim üretir ve herkes sıfırdan başlar.
-- Tamamen yeni anonim hesap istersen tarayıcıda site verilerini temizle.
