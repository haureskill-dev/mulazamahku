-- ══════════════════════════════════════════════════════════════════════
-- MULAZAMAHKU — Fix Foreign Key flyers_kajian_id_fkey (Opsional / Permanen)
-- 
-- Penyebab sebelumnya:
--   Tabel `flyers` punya constraint `flyers_kajian_id_fkey` yang hanya
--   merujuk ke tabel lama `jadwal_kajian`, padahal kajian baru disimpan
--   di tabel `kajian_tambahan`.
--
-- Catatan: Aplikasi sudah otomatis menyinkronkan kajian baru ke `jadwal_kajian`,
-- tetapi menjalankan SQL ini di Supabase Dashboard → SQL Editor akan melepas
-- constraint lama secara permanen agar tidak pernah terjadi error FK lagi.
-- ══════════════════════════════════════════════════════════════════════

ALTER TABLE public.flyers
  DROP CONSTRAINT IF EXISTS flyers_kajian_id_fkey;
