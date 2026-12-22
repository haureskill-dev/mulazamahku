import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { OjekMuslimahContact } from "@/types";
import { OJEK_CONTACTS } from "./dummyData";

const TABLE_NAME = "ojek_contacts";
const CACHE_KEY = "@mulazamahku_ojek_contacts_v1";

function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  if (digits.startsWith("8")) return "62" + digits;
  return digits;
}

function isMissingTableError(err: any): boolean {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

function sortDrivers(list: OjekMuslimahContact[]): OjekMuslimahContact[] {
  return [...list].sort((a, b) => {
    const ja = a.jenis === "mobil" ? 1 : 0;
    const jb = b.jenis === "mobil" ? 1 : 0;
    if (ja !== jb) return ja - jb; // Motor dulu, lalu Mobil Muslimah
    return (a.nama || "").localeCompare(b.nama || "", "id", { sensitivity: "base" });
  });
}

function mergeWithDefaults(remoteOrLocal: OjekMuslimahContact[]): OjekMuslimahContact[] {
  const defaults: OjekMuslimahContact[] = OJEK_CONTACTS.map((d) => ({
    ...d,
    jenis: d.jenis ?? "motor",
  }));
  const map = new Map<string, OjekMuslimahContact>();
  for (const d of defaults) map.set(d.id, d);
  for (const item of remoteOrLocal) {
    map.set(item.id, {
      ...item,
      jenis: item.jenis === "mobil" ? "mobil" : "motor",
    });
  }
  return sortDrivers(Array.from(map.values()));
}

async function readCache(): Promise<OjekMuslimahContact[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeCache(list: OjekMuslimahContact[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {}
}

export interface DriverMutationResult {
  success: boolean;
  syncedToCloud: boolean;
  missingTable?: boolean;
  drivers: OjekMuslimahContact[];
  error?: string;
}

export const OjekService = {
  normalizePhone,

  async getAllDrivers(): Promise<OjekMuslimahContact[]> {
    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .select("id, nama, phone, jenis, catatan");

      if (!error && data) {
        const mapped: OjekMuslimahContact[] = data.map((row: any) => ({
          id: String(row.id),
          nama: String(row.nama),
          phone: normalizePhone(String(row.phone)),
          jenis: row.jenis === "mobil" ? "mobil" : "motor",
          catatan: row.catatan || undefined,
        }));
        const finalList = data.length > 0 ? sortDrivers(mapped) : mergeWithDefaults([]);
        await writeCache(finalList);
        return finalList;
      }
    } catch {}

    const cached = await readCache();
    return mergeWithDefaults(cached);
  },

  async addDriver(
    payload: {
      nama: string;
      phone: string;
      jenis: "motor" | "mobil";
      catatan?: string;
    },
    createdBy?: string
  ): Promise<DriverMutationResult> {
    const cleanPhone = normalizePhone(payload.phone);
    if (!payload.nama.trim() || !cleanPhone) {
      return {
        success: false,
        syncedToCloud: false,
        drivers: await this.getAllDrivers(),
        error: "Nama dan nomor WhatsApp wajib diisi.",
      };
    }

    const newDriver: OjekMuslimahContact = {
      id: `drv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nama: payload.nama.trim(),
      phone: cleanPhone,
      jenis: payload.jenis,
      catatan: payload.catatan?.trim() || undefined,
    };

    const current = await this.getAllDrivers();
    const updated = sortDrivers([...current, newDriver]);
    await writeCache(updated);

    try {
      const { error } = await supabase.from(TABLE_NAME).upsert(
        {
          id: newDriver.id,
          nama: newDriver.nama,
          phone: newDriver.phone,
          jenis: newDriver.jenis,
          catatan: newDriver.catatan || null,
          created_by: createdBy || null,
        },
        { onConflict: "id" }
      );

      if (error) {
        return {
          success: true,
          syncedToCloud: false,
          missingTable: isMissingTableError(error),
          drivers: updated,
          error: error.message,
        };
      }

      return { success: true, syncedToCloud: true, drivers: updated };
    } catch (e: any) {
      return {
        success: true,
        syncedToCloud: false,
        drivers: updated,
        error: e?.message || "Gagal sinkron ke server.",
      };
    }
  },

  async deleteDriver(id: string): Promise<DriverMutationResult> {
    const current = await this.getAllDrivers();
    const updated = current.filter((d) => d.id !== id);
    await writeCache(updated);

    try {
      const { error } = await supabase.from(TABLE_NAME).delete().eq("id", id);
      if (error) {
        return {
          success: true,
          syncedToCloud: false,
          missingTable: isMissingTableError(error),
          drivers: updated,
          error: error.message,
        };
      }
      return { success: true, syncedToCloud: true, drivers: updated };
    } catch (e: any) {
      return {
        success: true,
        syncedToCloud: false,
        drivers: updated,
        error: e?.message || "Gagal menghapus dari server.",
      };
    }
  },
};
