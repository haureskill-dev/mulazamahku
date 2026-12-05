-- ══════════════════════════════════════════════════════════════════════
-- MULAZAMAHKU — Sinkronkan SEMUA pengguna dari auth.users ke user_logs
-- Jalankan SQL ini SEKALI di Supabase Dashboard → SQL Editor
-- agar seluruh Pengajar, Admin, & Murid yang login Google langsung muncul
-- di daftar "Lihat Pengguna yang Bergabung" pada Mode Developer.
-- ══════════════════════════════════════════════════════════════════════

-- 1. Pastikan RLS user_logs mengizinkan SELECT & INSERT
ALTER TABLE IF EXISTS public.user_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow select user_logs for all" ON public.user_logs;
CREATE POLICY "Allow select user_logs for all"
  ON public.user_logs FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Allow insert user_logs for all" ON public.user_logs;
CREATE POLICY "Allow insert user_logs for all"
  ON public.user_logs FOR INSERT TO anon, authenticated WITH CHECK (true);

-- 2. Backfill semua pengguna yang sudah pernah login Google di auth.users ke public.user_logs
INSERT INTO public.user_logs (nama, email, platform, logged_in_at)
SELECT
  COALESCE(
    u.raw_user_meta_data->>'full_name',
    u.raw_user_meta_data->>'name',
    split_part(u.email, '@', 1)
  ) AS nama,
  u.email,
  'google' AS platform,
  COALESCE(u.last_sign_in_at, u.created_at, now()) AS logged_in_at
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_logs l
    WHERE lower(l.email) = lower(u.email)
  );

-- 3. Trigger otomatis: setiap ada user baru / login ulang di auth.users, langsung tercatat di user_logs
CREATE OR REPLACE FUNCTION public.sync_auth_user_to_user_logs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.email IS NOT NULL THEN
    INSERT INTO public.user_logs (nama, email, platform, logged_in_at)
    VALUES (
      COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        split_part(NEW.email, '@', 1)
      ),
      NEW.email,
      'google',
      COALESCE(NEW.last_sign_in_at, now())
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_sync_logs ON auth.users;
CREATE TRIGGER on_auth_user_sync_logs
  AFTER INSERT OR UPDATE OF last_sign_in_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_auth_user_to_user_logs();

-- 4. RPC fungsi agar Mode Developer bisa membaca gabungan lengkap auth.users + user_logs
CREATE OR REPLACE FUNCTION public.get_all_registered_users()
RETURNS TABLE (
  nama TEXT,
  email TEXT,
  platform TEXT,
  last_login TIMESTAMPTZ,
  login_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  WITH combined AS (
    SELECT
      COALESCE(
        u.raw_user_meta_data->>'full_name',
        u.raw_user_meta_data->>'name',
        split_part(u.email, '@', 1)
      ) AS nama,
      lower(trim(u.email)) AS email,
      'google'::TEXT AS platform,
      COALESCE(u.last_sign_in_at, u.created_at) AS ts
    FROM auth.users u
    WHERE u.email IS NOT NULL
    UNION ALL
    SELECT
      l.nama,
      lower(trim(l.email)) AS email,
      COALESCE(l.platform, 'app') AS platform,
      l.logged_in_at AS ts
    FROM public.user_logs l
    WHERE l.email IS NOT NULL
  )
  SELECT
    (ARRAY_AGG(c.nama ORDER BY length(COALESCE(c.nama, '')) DESC, c.ts DESC))[1] AS nama,
    c.email,
    (ARRAY_AGG(c.platform ORDER BY c.ts DESC))[1] AS platform,
    MAX(c.ts) AS last_login,
    COUNT(*)::BIGINT AS login_count
  FROM combined c
  GROUP BY c.email
  ORDER BY MAX(c.ts) DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_all_registered_users() TO anon, authenticated;
