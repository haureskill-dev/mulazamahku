-- ══════════════════════════════════════════════════════════════════════
-- MULAZAMAHKU — Tabel Kontak Driver Ojek & Mobil Muslimah
-- Jalankan SQL ini sekali saja di Supabase Dashboard → SQL Editor → Run
-- agar driver baru yang ditambahkan Admin tersinkron ke semua HP & Web.
-- ══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.ojek_contacts (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  phone TEXT NOT NULL,
  jenis TEXT NOT NULL DEFAULT 'motor' CHECK (jenis IN ('motor', 'mobil')),
  catatan TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Aktifkan RLS & izinkan akses baca/tulis untuk anon dan authenticated
-- (pembatasan UI tambah/edit/hapus tetap hanya untuk Admin di aplikasi)
ALTER TABLE public.ojek_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all ojek_contacts" ON public.ojek_contacts;
CREATE POLICY "Allow all ojek_contacts"
  ON public.ojek_contacts FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

-- Seed 3 driver awal (aman dijalankan berulang)
INSERT INTO public.ojek_contacts (id, nama, phone, jenis, catatan) VALUES
  ('1', 'Bu Ojek Muslimah', '6282179375736', 'motor', NULL),
  ('2', 'Ummu Tama', '6281953993941', 'motor', NULL),
  ('3', 'Ummu Tsabit', '6288293108711', 'motor', NULL)
ON CONFLICT (id) DO NOTHING;

-- Aktifkan Realtime agar penambahan driver langsung muncul di perangkat lain
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ojek_contacts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
