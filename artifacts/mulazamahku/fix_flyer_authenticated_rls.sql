-- ══════════════════════════════════════════════════════════════════════
-- MULAZAMAHKU — Fix RLS Flyers & Storage untuk pengguna login Google (authenticated)
-- Jalankan SQL ini di Supabase Dashboard → SQL Editor
-- ══════════════════════════════════════════════════════════════════════

-- 1. Tabel flyers: izinkan anon DAN authenticated (pengguna login Google di Web)
DROP POLICY IF EXISTS "Allow all flyers insert" ON public.flyers;
CREATE POLICY "Allow all flyers insert"
  ON public.flyers FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all flyers select" ON public.flyers;
CREATE POLICY "Allow all flyers select"
  ON public.flyers FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow all flyers update" ON public.flyers;
CREATE POLICY "Allow all flyers update"
  ON public.flyers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all flyers delete" ON public.flyers;
CREATE POLICY "Allow all flyers delete"
  ON public.flyers FOR DELETE TO anon, authenticated USING (true);

-- 2. Storage bucket 'flyers': izinkan anon DAN authenticated
DROP POLICY IF EXISTS "Allow all flyers storage insert" ON storage.objects;
CREATE POLICY "Allow all flyers storage insert"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'flyers');

DROP POLICY IF EXISTS "Allow all flyers storage select" ON storage.objects;
CREATE POLICY "Allow all flyers storage select"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'flyers');

DROP POLICY IF EXISTS "Allow all flyers storage delete" ON storage.objects;
CREATE POLICY "Allow all flyers storage delete"
  ON storage.objects FOR DELETE TO anon, authenticated
  USING (bucket_id = 'flyers');
