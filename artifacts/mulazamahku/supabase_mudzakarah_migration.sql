-- ══════════════════════════════════════════════════════════════════════
-- MULAZAMAHKU — Migrasi Tabel Mudzakarah (Sinkron Antar Akun & Perangkat)
-- Jalankan SQL ini sekali saja di Supabase Dashboard → SQL Editor → Run
-- ══════════════════════════════════════════════════════════════════════

-- 1. Tabel Topik Mudzakarah
CREATE TABLE IF NOT EXISTS public.mudzakarah_topics (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  pertanyaan TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_email TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabel Jawaban Mudzakarah
CREATE TABLE IF NOT EXISTS public.mudzakarah_jawaban (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES public.mudzakarah_topics(id) ON DELETE CASCADE,
  isi TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_email TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index agar urutan diskusi & balasan cepat
CREATE INDEX IF NOT EXISTS idx_mudzakarah_topics_created
  ON public.mudzakarah_topics (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mudzakarah_jawaban_topic
  ON public.mudzakarah_jawaban (topic_id, created_at ASC);

-- 3. Aktifkan RLS & izinkan akses baca/tulis untuk anon dan authenticated (Web Google & HP)
ALTER TABLE public.mudzakarah_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mudzakarah_jawaban ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all mudzakarah_topics" ON public.mudzakarah_topics;
CREATE POLICY "Allow all mudzakarah_topics"
  ON public.mudzakarah_topics FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all mudzakarah_jawaban" ON public.mudzakarah_jawaban;
CREATE POLICY "Allow all mudzakarah_jawaban"
  ON public.mudzakarah_jawaban FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

-- 4. Seed 3 diskusi awal agar tetap tersedia (aman dijalankan berulang)
INSERT INTO public.mudzakarah_topics (id, judul, pertanyaan, author_name, created_at) VALUES
  ('m1', 'Hukum membaca Al-Quran saat haid', 'Bagaimana hukum membaca Al-Quran tanpa menyentuh mushaf saat kondisi haid? Mohon penjelasannya.', 'Umi Fatimah', '2026-05-10T08:00:00Z'),
  ('m2', 'Amalan yang dianjurkan di bulan Dzulhijjah', 'Apa saja amalan sunnah yang sangat dianjurkan di 10 hari pertama Dzulhijjah? Bagi yang tidak berhaji.', 'Zainab', '2026-05-09T07:30:00Z'),
  ('m3', 'Tips menjaga konsistensi hadir kajian', 'Bagaimana cara sahabat semua menjaga semangat dan konsistensi hadir kajian? Kadang mudah futur nih.', 'Nurul', '2026-05-08T19:00:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.mudzakarah_jawaban (id, topic_id, isi, author_name, created_at) VALUES
  ('j1', 'm1', 'Jumhur ulama membolehkan membaca Al-Quran dari hafalan saat haid. Yang dilarang adalah menyentuh mushaf secara langsung. Wallahu a''lam.', 'Khadijah', '2026-05-10T09:00:00Z'),
  ('j2', 'm1', 'Bisa baca via HP atau tablet tanpa menyentuh mushaf fisik. Sebagian ulama membolehkan asal tidak ada unsur memegangnya.', 'Ummu Salmah', '2026-05-10T10:00:00Z'),
  ('j3', 'm2', 'Di antara amalan utama: puasa Tarwiyah (8 Dzulhijjah) dan Arafah (9 Dzulhijjah), perbanyak takbir, tahmid, tahlil, dan tasbih, serta memperbanyak sedekah.', 'Aisyah', '2026-05-09T08:00:00Z'),
  ('j4', 'm3', 'Cari teman yang satu tujuan, buat grup khusus untuk saling mengingatkan. Niatkan karena Allah, bukan karena semangat semata.', 'Maryam', '2026-05-08T19:30:00Z'),
  ('j5', 'm3', 'Buat jadwal khusus dan masukkan ke kalender. Jangan lupa catat faedah tiap kajian supaya ada ''kenangan'' yang mengikat kita untuk kembali.', 'Hafshah', '2026-05-08T20:00:00Z')
ON CONFLICT (id) DO NOTHING;

-- 5. Aktifkan Realtime agar diskusi baru langsung muncul otomatis di perangkat lain
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.mudzakarah_topics;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.mudzakarah_jawaban;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
