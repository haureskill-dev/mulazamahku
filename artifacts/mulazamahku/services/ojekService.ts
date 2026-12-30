import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { CloudKvStore } from "./cloudKvStore";
import { OjekMuslimahContact } from "@/types";
import { OJEK_CONTACTS } from "./dummyData";

const TABLE_NAME = "ojek_contacts";
const KV_NAMESPACE = "ojek_contacts_v1";
const CACHE_KEY = "@mulazamahku_ojek_contacts_v1";
const DELETED_CACHE_KEY = "@mulazamahku_ojek_deleted_v1";

interface OjekCloudPayload {
  drivers: OjekMuslimahContact[];
  deletedIds: string[];
  updatedAt: string;
}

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

function normalizeDriver(d: any): OjekMuslimahContact {
  return {
    id: String(d.id),
    nama: String(d.nama || "").trim(),
    phone: normalizePhone(String(d.phone || "")),
    jenis: d.jenis === "mobil" ? "mobil" : "motor",
    catatan: d.catatan ? String(d.catatan).trim() : undefined,
  };
}

function sortDrivers(list: OjekMuslimahContact[]): OjekMuslimahContact[] {
  return [...list].sort((a, b) => {
    // Mobil Muslimah & Motor masing-masing diurutkan rapi berdasarkan nama
    const ja = a.jenis === "mobil" ? 0 : 1;
    const jb = b.jenis === "mobil" ? 0 : 1;
    if (ja !== jb) return ja - jb;
    return (a.nama || "").localeCompare(b.nama || "", "id", { sensitivity: "base" });
  });
}

function buildMergedDriverList(
  sources: OjekMuslimahContact[][],
  deletedIds: Set<string>
): OjekMuslimahContact[] {
  const defaults: OjekMuslimahContact[] = OJEK_CONTACTS.map((d) => ({
    ...d,
    jenis: d.jenis ?? "motor",
  }));
  const map = new Map<string, OjekMuslimahContact>();
  for (const d of defaults) {
    if (!deletedIds.has(d.id)) map.set(d.id, normalizeDriver(d));
  }
  for (const list of sources) {
    for (const raw of list) {
      if (!raw || !raw.id) continue;
      const item = normalizeDriver(raw);
      if (deletedIds.has(item.id) || !item.nama || !item.phone) continue;
      map.set(item.id, item);
    }
  }
  return sortDrivers(Array.from(map.values()));
}

async function readCache(): Promise<OjekMuslimahContact[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeDriver) : [];
  } catch {
    return [];
  }
}

async function writeCache(list: OjekMuslimahContact[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {}
}

async function readDeletedIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DELETED_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function writeDeletedIds(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DELETED_CACHE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {}
}

function driverSignature(list: OjekMuslimahContact[]): string {
  return sortDrivers(list)
    .map((d) => `${d.id}|${d.nama}|${d.phone}|${d.jenis || "motor"}|${d.catatan || ""}`)
    .join(";;");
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

  /**
   * Ambil seluruh daftar driver Ojek & Mobil Muslimah serta otomatis menyinkronkan
   * driver lokal (misal driver Mobil yang sebelumnya ditambahkan di HP) ke Cloud Supabase
   * agar langsung muncul di Web maupun perangkat lainnya.
   */
  async getAllDrivers(): Promise<OjekMuslimahContact[]> {
    const [localCached, localDeleted] = await Promise.all([readCache(), readDeletedIds()]);

    // 1. Coba tabel khusus ojek_contacts terlebih dahulu
    try {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .select("id, nama, phone, jenis, catatan");

      if (!error && data) {
        const cloudDrivers = data.map(normalizeDriver);
        const deletedSet = new Set(localDeleted);
        const cloudIds = new Set(cloudDrivers.map((d) => d.id));
        const defaultIds = new Set(OJEK_CONTACTS.map((d) => d.id));

        // Jika ada driver custom/mobil di cache lokal HP yang belum naik ke tabel cloud, unggah otomatis
        const unsyncedLocal = localCached.filter(
          (d) => !deletedSet.has(d.id) && !cloudIds.has(d.id) && !defaultIds.has(d.id)
        );
        if (unsyncedLocal.length > 0) {
          for (const drv of unsyncedLocal) {
            await supabase.from(TABLE_NAME).upsert(
              {
                id: drv.id,
                nama: drv.nama,
                phone: drv.phone,
                jenis: drv.jenis || "motor",
                catatan: drv.catatan || null,
              },
              { onConflict: "id" }
            );
          }
        }

        const merged =
          cloudDrivers.length > 0 || unsyncedLocal.length > 0
            ? sortDrivers(
                [...cloudDrivers, ...unsyncedLocal].filter((d) => !deletedSet.has(d.id))
              )
            : buildMergedDriverList([], deletedSet);

        await writeCache(merged);
        return merged;
      }
    } catch {}

    // 2. Fallback Cloud KV Store di Supabase (aktif otomatis walau ojek_contacts belum dibuat)
    const kvRes = await CloudKvStore.get<OjekCloudPayload>(KV_NAMESPACE);
    if (kvRes.ok) {
      const cloudDrivers = Array.isArray(kvRes.data?.drivers)
        ? kvRes.data!.drivers.map(normalizeDriver)
        : [];
      const cloudDeleted = Array.isArray(kvRes.data?.deletedIds)
        ? kvRes.data!.deletedIds.map(String)
        : [];
      const combinedDeleted = Array.from(new Set([...cloudDeleted, ...localDeleted]));
      const deletedSet = new Set(combinedDeleted);

      // Hanya gabungkan driver custom dari perangkat ini (mis. drv_* / mobil) yang belum dihapus di cloud
      const cloudDeletedSet = new Set(cloudDeleted);
      const defaultIds = new Set(OJEK_CONTACTS.map((d) => d.id));
      const localCustomToPush = localCached.filter(
        (d) =>
          !cloudDeletedSet.has(d.id) &&
          (!defaultIds.has(d.id) || d.jenis === "mobil")
      );

      // Prioritaskan data terbaru dari cloud di atas lokal untuk ID yang sama
      const merged = buildMergedDriverList([localCustomToPush, cloudDrivers], deletedSet);

      const needsCloudPush =
        !kvRes.data ||
        driverSignature(merged) !== driverSignature(cloudDrivers) ||
        combinedDeleted.length !== cloudDeleted.length;

      if (needsCloudPush) {
        await CloudKvStore.set<OjekCloudPayload>(KV_NAMESPACE, {
          drivers: merged,
          deletedIds: combinedDeleted,
          updatedAt: new Date().toISOString(),
        });
      }

      await Promise.all([writeCache(merged), writeDeletedIds(combinedDeleted)]);
      return merged;
    }

    // 3. Offline murni
    return buildMergedDriverList([localCached], new Set(localDeleted));
  },

  async _persistToCloud(
    drivers: OjekMuslimahContact[],
    deletedIds: string[],
    changedDriver?: OjekMuslimahContact,
    createdBy?: string,
    removedId?: string
  ): Promise<{ syncedToCloud: boolean; error?: string }> {
    // Coba tabel khusus ojek_contacts dulu
    try {
      if (removedId) {
        const { error } = await supabase.from(TABLE_NAME).delete().eq("id", removedId);
        if (!error) return { syncedToCloud: true };
        if (!isMissingTableError(error)) {
          // Tetap simpan ke CloudKvStore sebagai cadangan
        }
      } else if (changedDriver) {
        const { error } = await supabase.from(TABLE_NAME).upsert(
          {
            id: changedDriver.id,
            nama: changedDriver.nama,
            phone: changedDriver.phone,
            jenis: changedDriver.jenis || "motor",
            catatan: changedDriver.catatan || null,
            created_by: createdBy || null,
          },
          { onConflict: "id" }
        );
        if (!error) return { syncedToCloud: true };
      }
    } catch {}

    // Simpan ke CloudKvStore di Supabase agar 100% tersinkron antara Aplikasi HP & Web
    const kv = await CloudKvStore.set<OjekCloudPayload>(KV_NAMESPACE, {
      drivers,
      deletedIds,
      updatedAt: new Date().toISOString(),
    });
    return { syncedToCloud: kv.ok, error: kv.error };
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

    const [current, deletedIds] = await Promise.all([this.getAllDrivers(), readDeletedIds()]);
    const cleanDeleted = deletedIds.filter((id) => id !== newDriver.id);
    const updated = sortDrivers([...current, newDriver]);
    await Promise.all([writeCache(updated), writeDeletedIds(cleanDeleted)]);

    const cloud = await this._persistToCloud(updated, cleanDeleted, newDriver, createdBy);
    return {
      success: true,
      syncedToCloud: cloud.syncedToCloud,
      drivers: updated,
      error: cloud.error,
    };
  },

  async updateDriver(
    id: string,
    payload: {
      nama: string;
      phone: string;
      jenis: "motor" | "mobil";
      catatan?: string;
    },
    updatedBy?: string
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

    const [current, deletedIds] = await Promise.all([this.getAllDrivers(), readDeletedIds()]);
    const edited: OjekMuslimahContact = {
      id,
      nama: payload.nama.trim(),
      phone: cleanPhone,
      jenis: payload.jenis,
      catatan: payload.catatan?.trim() || undefined,
    };

    const exists = current.some((d) => d.id === id);
    const updated = sortDrivers(
      exists ? current.map((d) => (d.id === id ? edited : d)) : [...current, edited]
    );
    const cleanDeleted = deletedIds.filter((x) => x !== id);
    await Promise.all([writeCache(updated), writeDeletedIds(cleanDeleted)]);

    const cloud = await this._persistToCloud(updated, cleanDeleted, edited, updatedBy);
    return {
      success: true,
      syncedToCloud: cloud.syncedToCloud,
      drivers: updated,
      error: cloud.error,
    };
  },

  async deleteDriver(id: string): Promise<DriverMutationResult> {
    const [current, deletedIds] = await Promise.all([this.getAllDrivers(), readDeletedIds()]);
    const updated = current.filter((d) => d.id !== id);
    const nextDeleted = Array.from(new Set([...deletedIds, id]));
    await Promise.all([writeCache(updated), writeDeletedIds(nextDeleted)]);

    const cloud = await this._persistToCloud(updated, nextDeleted, undefined, undefined, id);
    return {
      success: true,
      syncedToCloud: cloud.syncedToCloud,
      drivers: updated,
      error: cloud.error,
    };
  },
};
