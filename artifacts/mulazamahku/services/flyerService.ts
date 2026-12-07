import { Platform } from "react-native";
import { supabase } from "./supabase";
import { decode } from "base64-arraybuffer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Flyer } from "@/types";
import { DUMMY_KAJIAN } from "./dummyData";
import { sendPushToAllUsers } from "./pushTokenService";

const BUCKET_NAME = "flyers";
const TABLE_NAME = "flyers";
const FLYER_CACHE_KEY = "@mulazamahku_flyers_cache";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB setelah kompresi
const WEB_COMPRESS_THRESHOLD_BYTES = 2.5 * 1024 * 1024; // Kompres otomatis di web jika > 2.5MB
const LOG_PREFIX = "[FlyerService]";

export interface PreloadedImageData {
  base64: string;
  mimeType?: string;
}

function getExtFromMime(contentType: string): string {
  const lower = contentType.toLowerCase();
  if (lower.includes("png")) return "png";
  if (lower.includes("webp")) return "webp";
  if (lower.includes("gif")) return "gif";
  return "jpg";
}

function estimateBase64Bytes(base64: string): number {
  const clean = base64.replace(/\s/g, "");
  return Math.floor((clean.length * 3) / 4);
}

/**
 * Kompres gambar besar di Web menggunakan HTML5 Canvas agar poster Canva/HD > 5MB tetap berhasil diupload.
 */
async function compressImageOnWeb(
  sourceUrl: string,
  maxDimension = 1600,
  quality = 0.85
): Promise<{ base64: string; contentType: string; ext: string; sizeBytes: number } | null> {
  if (Platform.OS !== "web" || typeof document === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat gambar untuk kompresi."));
      el.src = sourceUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Latar putih untuk PNG transparan saat dikonversi ke JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const marker = ";base64,";
    const idx = dataUrl.indexOf(marker);
    if (idx === -1) return null;

    const base64 = dataUrl.slice(idx + marker.length);
    return {
      base64,
      contentType: "image/jpeg",
      ext: "jpg",
      sizeBytes: estimateBase64Bytes(base64),
    };
  } catch (e) {
    console.warn(LOG_PREFIX, "Kompresi canvas web dilewati:", e);
    return null;
  }
}

/**
 * Helper: konversi image URI (atau preloaded base64 dari ImagePicker) ke base64 + contentType.
 */
async function resolveImageData(
  imageUri: string,
  preloaded?: PreloadedImageData | null
): Promise<{ base64: string; sizeBytes: number; contentType: string; ext: string }> {
  let base64 = "";
  let contentType = "image/jpeg";

  // 1. Prioritas utama: pakai base64 langsung dari ImagePicker (tidak tergantung fetch file:// atau blob:)
  if (preloaded?.base64) {
    base64 = preloaded.base64.replace(/\s/g, "");
    contentType =
      preloaded.mimeType && preloaded.mimeType.startsWith("image/")
        ? preloaded.mimeType
        : "image/jpeg";
  } else if (imageUri.startsWith("data:")) {
    // 2. Parse data: URI secara toleran (mendukung charset/name/whitespace)
    const marker = ";base64,";
    const idx = imageUri.indexOf(marker);
    if (idx === -1) {
      throw new Error("[Baca Gambar] Format data URI gambar tidak valid.");
    }
    const header = imageUri.slice(5, idx);
    const mime = header.split(";")[0].trim();
    contentType = mime.startsWith("image/") ? mime : "image/jpeg";
    base64 = imageUri.slice(idx + marker.length).replace(/\s/g, "");
  } else {
    // 3. Fallback: fetch blob: (web) atau file:// (native)
    let response: Response;
    try {
      response = await fetch(imageUri);
    } catch (err: any) {
      throw new Error(`[Baca Gambar] Gagal membaca file gambar: ${err?.message || "akses ditolak"}`);
    }
    if (!response.ok) {
      throw new Error("[Baca Gambar] Gagal membaca file gambar dari perangkat.");
    }
    const blob = await response.blob();
    contentType = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";

    base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const commaIdx = result.indexOf(",");
        if (commaIdx === -1 || !result.slice(commaIdx + 1)) {
          reject(new Error("[Baca Gambar] Format gambar tidak dapat dibaca."));
          return;
        }
        resolve(result.slice(commaIdx + 1).replace(/\s/g, ""));
      };
      reader.onerror = () => reject(new Error("[Baca Gambar] Gagal mengonversi gambar."));
      reader.readAsDataURL(blob);
    });
  }

  let sizeBytes = estimateBase64Bytes(base64);
  let ext = getExtFromMime(contentType);

  // Kompres otomatis di Web jika ukuran gambar besar (> 2.5MB) agar cepat & tidak ditolak storage
  if (Platform.OS === "web" && sizeBytes > WEB_COMPRESS_THRESHOLD_BYTES) {
    const dataUrlForCanvas = imageUri.startsWith("blob:")
      ? imageUri
      : `data:${contentType};base64,${base64}`;
    const compressed = await compressImageOnWeb(dataUrlForCanvas);
    if (compressed && compressed.sizeBytes < sizeBytes) {
      console.log(
        LOG_PREFIX,
        `Kompresi web berhasil: ${(sizeBytes / 1024 / 1024).toFixed(2)}MB -> ${(compressed.sizeBytes / 1024 / 1024).toFixed(2)}MB`
      );
      base64 = compressed.base64;
      contentType = compressed.contentType;
      ext = compressed.ext;
      sizeBytes = compressed.sizeBytes;
    }
  }

  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `Ukuran gambar terlalu besar (${(sizeBytes / 1024 / 1024).toFixed(1)}MB). Maksimal 10MB.`
    );
  }

  return { base64, sizeBytes, contentType, ext };
}

function formatSupabaseError(stage: string, message: string): string {
  const lower = (message || "").toLowerCase();
  if (lower.includes("foreign key")) {
    return `[${stage}] ID kajian belum terdaftar di tabel jadwal_kajian (${message}). Silakan coba lagi atau jalankan fix_flyer_foreign_key.sql di Supabase SQL Editor.`;
  }
  if (lower.includes("row-level security") || lower.includes("403") || lower.includes("permission denied")) {
    return `[${stage}] Ditolak izin RLS Supabase (${message}). Jalankan file fix_flyer_authenticated_rls.sql di Supabase SQL Editor agar akun yang login Google juga diizinkan mengupload flyer.`;
  }
  if (lower.includes("invalid input syntax for type date") || lower.includes("out of range")) {
    return `[${stage}] Format tanggal tidak valid (${message}). Gunakan format DD/MM/YYYY (mis. 08/12/2026) atau pilih dari kalender.`;
  }
  return `[${stage}] ${message}`;
}

/**
 * Pastikan kajian_id (terutama kajian baru dari tabel kajian_tambahan) juga terdaftar di tabel
 * induk `jadwal_kajian` agar constraint `flyers_kajian_id_fkey` tidak menolak insert/update flyer.
 */
async function ensureKajianExistsInParentTable(kajianId: string): Promise<void> {
  if (!kajianId) return;
  try {
    const { data: existing } = await supabase
      .from("jadwal_kajian")
      .select("id")
      .eq("id", kajianId)
      .maybeSingle();

    if (existing?.id) return;

    // Cari detail kajian di kajian_tambahan dulu, lalu fallback ke DUMMY_KAJIAN
    const { data: customRow } = await supabase
      .from("kajian_tambahan")
      .select("id, judul, ustadz, waktu, hari, lokasi")
      .eq("id", kajianId)
      .maybeSingle();

    const dummyRow = DUMMY_KAJIAN.find((d) => d.id === kajianId);

    const payload = {
      id: kajianId,
      judul: customRow?.judul || dummyRow?.judul || "Kajian Mulazamah",
      ustadz: customRow?.ustadz || dummyRow?.ustadz || "Ustadzah Rubeya Litiloly, S.Kom.",
      waktu: customRow?.waktu || dummyRow?.waktu || "-",
      hari: customRow?.hari || dummyRow?.hari || "-",
      lokasi: customRow?.lokasi || dummyRow?.lokasi || "-",
      status: "aktif",
    };

    const { error } = await supabase
      .from("jadwal_kajian")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      console.warn(LOG_PREFIX, "Gagal mirror kajian ke jadwal_kajian:", error.message);
    }
  } catch (e: any) {
    console.warn(LOG_PREFIX, "Error ensureKajianExistsInParentTable:", e?.message);
  }
}

/**
 * Helper: upload base64 ke Supabase Storage dan return public URL.
 */
async function uploadToStorage(
  base64: string,
  contentType = "image/jpeg",
  ext = "jpg"
): Promise<{ publicUrl: string; filePath: string }> {
  const fileName = `flyer_${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;
  const filePath = `uploads/${fileName}`;

  const arrayBuffer = decode(base64);
  const uploadBody =
    Platform.OS === "web" && typeof Blob !== "undefined"
      ? new Blob([arrayBuffer], { type: contentType })
      : arrayBuffer;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, uploadBody, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError("Upload Storage", uploadError.message));
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(filePath);

  return { publicUrl: urlData.publicUrl, filePath };
}

/**
 * Helper: hapus file lama dari Supabase Storage berdasarkan public URL.
 * Best-effort — tidak throw error.
 */
async function cleanupOldImage(oldImageUrl: string): Promise<void> {
  try {
    const match = oldImageUrl.match(/\/storage\/v1\/object\/public\/flyers\/(.+)$/);
    if (!match) return;

    const oldPath = match[1];
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([oldPath]);
    if (error) {
      console.warn(LOG_PREFIX, "Gagal hapus gambar lama:", error.message);
    } else {
      console.log(LOG_PREFIX, "Gambar lama berhasil dihapus:", oldPath);
    }
  } catch (e: any) {
    console.warn(LOG_PREFIX, "Error cleanup gambar lama:", e?.message);
  }
}

export const FlyerService = {
  /**
   * Upload flyer (gambar poster) ke Supabase Storage dan simpan metadata.
   * Hanya Admin yang bisa upload flyer.
   */
  async uploadFlyer(
    imageUri: string,
    kajianId: string,
    keterangan: string,
    tanggalBerlaku: string,
    uploaderName: string,
    preloadedImage?: PreloadedImageData | null
  ): Promise<{ success: boolean; error?: string; pushResult?: { sent: number; errors: number } }> {
    try {
      const { base64, contentType, ext } = await resolveImageData(imageUri, preloadedImage);

      // Upload ke Storage
      const { publicUrl } = await uploadToStorage(base64, contentType, ext);

      // Validasi format tanggal agar tidak pernah kirim string rusak ke kolom DATE
      const safeTanggal =
        tanggalBerlaku && /^\d{4}-\d{2}-\d{2}$/.test(tanggalBerlaku.trim())
          ? tanggalBerlaku.trim()
          : null;

      // Pastikan kajian_id (termasuk kajian dari kajian_tambahan) terdaftar di tabel induk jadwal_kajian
      await ensureKajianExistsInParentTable(kajianId);

      // Insert metadata ke database
      const { error: insertError } = await supabase.from(TABLE_NAME).insert({
        kajian_id: kajianId,
        image_url: publicUrl,
        keterangan,
        tanggal_berlaku: safeTanggal,
        dibuat_oleh: uploaderName,
      });

      if (insertError) {
        return {
          success: false,
          error: formatSupabaseError("Simpan Database", insertError.message),
        };
      }

      // Kirim push notification dari aplikasi native (di web diblokir CORS browser -> ditangani webhook/server)
      let pushResult = { sent: 0, errors: 0 };
      if (Platform.OS !== "web") {
        try {
          const result = await sendPushToAllUsers(
            "📢 Info Kajian Terbaru",
            keterangan
              ? keterangan.substring(0, 120) + (keterangan.length > 120 ? "..." : "")
              : "Ada flyer kajian baru yang diupload.",
            { kajianId, type: "flyer" }
          );
          pushResult = { sent: result.sent, errors: result.errors };
          console.log(LOG_PREFIX, `Push result: ${result.sent} terkirim, ${result.errors} gagal`);
        } catch (e: any) {
          console.warn(LOG_PREFIX, "Push notification gagal:", e?.message);
          pushResult = { sent: 0, errors: -1 };
        }
      }

      return { success: true, pushResult };
    } catch (e: any) {
      return { success: false, error: e?.message || "Upload gagal" };
    }
  },

  /**
   * Ambil semua flyer (dengan offline cache)
   */
  async getAllFlyers(): Promise<Flyer[]> {
    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) {
        return this._getFromCache();
      }

      const sorted = (data as Flyer[]).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      await AsyncStorage.setItem(FLYER_CACHE_KEY, JSON.stringify(sorted));
      return sorted;
    } catch {
      return this._getFromCache();
    }
  },

  /**
   * Update metadata flyer (dan opsional ganti gambar).
   */
  async updateFlyer(
    id: string,
    kajianId: string,
    keterangan: string,
    tanggalBerlaku: string,
    newImageUri?: string,
    preloadedImage?: PreloadedImageData | null
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const safeTanggal =
        tanggalBerlaku && /^\d{4}-\d{2}-\d{2}$/.test(tanggalBerlaku.trim())
          ? tanggalBerlaku.trim()
          : null;

      const updateData: any = {
        kajian_id: kajianId,
        keterangan,
        tanggal_berlaku: safeTanggal,
      };

      // Jika ada gambar baru, upload dulu dan cleanup gambar lama
      if (newImageUri) {
        const { data: oldRecord } = await supabase
          .from(TABLE_NAME)
          .select("image_url")
          .eq("id", id)
          .single();

        const { base64, contentType, ext } = await resolveImageData(newImageUri, preloadedImage);
        const { publicUrl } = await uploadToStorage(base64, contentType, ext);
        updateData.image_url = publicUrl;

        if (oldRecord?.image_url) {
          cleanupOldImage(oldRecord.image_url);
        }
      }

      // Pastikan kajian_id terdaftar di tabel induk jadwal_kajian
      await ensureKajianExistsInParentTable(kajianId);

      const { error } = await supabase
        .from(TABLE_NAME)
        .update(updateData)
        .eq("id", id);

      if (error) {
        return {
          success: false,
          error: formatSupabaseError("Update Database", error.message),
        };
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Update gagal" };
    }
  },

  async _getFromCache(): Promise<Flyer[]> {
    try {
      const cached = await AsyncStorage.getItem(FLYER_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Flyer[];
        return parsed.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
    } catch {}
    return [];
  },

  /**
   * Ambil flyer berdasarkan kajian ID
   */
  async getFlyersByKajian(kajianId: string): Promise<Flyer[]> {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select("*")
      .eq("kajian_id", kajianId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as Flyer[];
  },

  /**
   * Hapus flyer (termasuk cleanup gambar dari Storage)
   */
  async deleteFlyer(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data: record } = await supabase
        .from(TABLE_NAME)
        .select("image_url")
        .eq("id", id)
        .single();

      const { error } = await supabase.from(TABLE_NAME).delete().eq("id", id);
      if (error) {
        return {
          success: false,
          error: formatSupabaseError("Hapus Database", error.message),
        };
      }

      if (record?.image_url) {
        cleanupOldImage(record.image_url);
      }

      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Hapus gagal" };
    }
  },
};
