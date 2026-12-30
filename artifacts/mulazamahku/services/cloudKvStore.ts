import { supabase } from "./supabase";

const KV_TABLE = "kajian_progress";
const KEY_PREFIX = "__sync_";

function formatKey(namespace: string): string {
  const clean = namespace.trim().replace(/[^a-zA-Z0-9_@.-]/g, "_");
  return clean.startsWith(KEY_PREFIX) ? clean : `${KEY_PREFIX}${clean}__`;
}

/**
 * Penyimpanan JSON tersinkron di Supabase menggunakan baris khusus bertanda `__sync_*__`
 * pada tabel `kajian_progress` yang sudah aktif untuk anon & authenticated.
 * Tidak bentrok dengan progres kajian asli karena ProgressService hanya membaca per kajian_id spesifik.
 */
export const CloudKvStore = {
  formatKey,

  async get<T>(namespace: string): Promise<{ data: T | null; updatedAt: string | null; ok: boolean }> {
    const key = formatKey(namespace);
    try {
      const { data, error } = await supabase
        .from(KV_TABLE)
        .select("progress, updated_at")
        .eq("kajian_id", key)
        .maybeSingle();

      if (error) {
        return { data: null, updatedAt: null, ok: false };
      }
      if (!data || !data.progress) {
        return { data: null, updatedAt: null, ok: true };
      }
      const parsed = JSON.parse(data.progress) as T;
      return { data: parsed, updatedAt: data.updated_at ?? null, ok: true };
    } catch {
      return { data: null, updatedAt: null, ok: false };
    }
  },

  async set<T>(namespace: string, value: T): Promise<{ ok: boolean; error?: string }> {
    const key = formatKey(namespace);
    try {
      const serialized = JSON.stringify(value);
      const { error } = await supabase.from(KV_TABLE).upsert(
        {
          kajian_id: key,
          progress: serialized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "kajian_id" }
      );
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || "Gagal menyimpan sinkronisasi cloud." };
    }
  },
};
