import { supabase } from "./supabase";
import { RujukanKitab } from "@/types";
import { DUMMY_KAJIAN } from "./dummyData";

const TABLE_NAME = "rujukan_kitab";

async function ensureKajianInParentTable(kajianId: string | null): Promise<void> {
  if (!kajianId) return;
  try {
    const { data: existing } = await supabase
      .from("jadwal_kajian")
      .select("id")
      .eq("id", kajianId)
      .maybeSingle();
    if (existing?.id) return;

    const { data: customRow } = await supabase
      .from("kajian_tambahan")
      .select("id, judul, ustadz, waktu, hari, lokasi")
      .eq("id", kajianId)
      .maybeSingle();
    const dummyRow = DUMMY_KAJIAN.find((d) => d.id === kajianId);

    await supabase.from("jadwal_kajian").upsert(
      {
        id: kajianId,
        judul: customRow?.judul || dummyRow?.judul || "Kajian Mulazamah",
        ustadz: customRow?.ustadz || dummyRow?.ustadz || "Ustadzah Rubeya Litiloly, S.Kom.",
        waktu: customRow?.waktu || dummyRow?.waktu || "-",
        hari: customRow?.hari || dummyRow?.hari || "-",
        lokasi: customRow?.lokasi || dummyRow?.lokasi || "-",
        status: "aktif",
      },
      { onConflict: "id" }
    );
  } catch {}
}

export const RujukanService = {
  /**
   * Tambah rujukan kitab baru (dengan link/URL file PDF opsional).
   * Hanya Admin, Pengajar, & Developer.
   */
  async addRujukan(
    judulKitab: string,
    penulis: string,
    deskripsi: string,
    kajianId: string | null,
    izinPenggunaan: boolean,
    catatanIzin: string,
    uploaderName: string,
    pdfUri?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const cleanKajianId = kajianId || null;
      await ensureKajianInParentTable(cleanKajianId);

      const fileUrl = pdfUri && pdfUri.trim() ? pdfUri.trim() : null;

      const { error: insertError } = await supabase.from(TABLE_NAME).insert({
        kajian_id: cleanKajianId,
        judul_kitab: judulKitab.trim(),
        penulis: penulis.trim() || null,
        deskripsi: deskripsi.trim() || null,
        file_url: fileUrl,
        izin_penggunaan: izinPenggunaan,
        catatan_izin: catatanIzin.trim() || null,
        dibuat_oleh: uploaderName,
      });

      if (insertError) {
        return { success: false, error: insertError.message };
      }

      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Gagal menambahkan" };
    }
  },

  /**
   * Edit rujukan kitab (termasuk ubah atau hapus link/URL kitab).
   * Hanya Admin, Pengajar, & Developer.
   */
  async updateRujukan(
    id: string,
    updates: {
      judulKitab: string;
      penulis: string;
      deskripsi: string;
      kajianId: string | null;
      izinPenggunaan: boolean;
      catatanIzin: string;
      pdfUri?: string | null;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const cleanKajianId = updates.kajianId || null;
      await ensureKajianInParentTable(cleanKajianId);

      const cleanUrl = updates.pdfUri && updates.pdfUri.trim() ? updates.pdfUri.trim() : null;

      const { error } = await supabase
        .from(TABLE_NAME)
        .update({
          kajian_id: cleanKajianId,
          judul_kitab: updates.judulKitab.trim(),
          penulis: updates.penulis.trim() || null,
          deskripsi: updates.deskripsi.trim() || null,
          file_url: cleanUrl,
          izin_penggunaan: updates.izinPenggunaan,
          catatan_izin: updates.catatanIzin.trim() || null,
        })
        .eq("id", id);

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Gagal memperbarui rujukan" };
    }
  },

  /**
   * Ambil semua rujukan kitab
   */
  async getAllRujukan(): Promise<RujukanKitab[]> {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as RujukanKitab[];
  },

  /**
   * Ambil rujukan berdasarkan kajian ID
   */
  async getRujukanByKajian(kajianId: string): Promise<RujukanKitab[]> {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .eq("kajian_id", kajianId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as RujukanKitab[];
  },

  /**
   * Hapus rujukan kitab
   */
  async deleteRujukan(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.from(TABLE_NAME).delete().eq("id", id);
      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Gagal menghapus rujukan" };
    }
  },
};
