import { Kajian, Flyer } from "@/types";
import { DUMMY_KAJIAN } from "@/services/dummyData";
import { KajianTambahanService } from "@/services/kajianTambahanService";
import { FlyerService } from "@/services/flyerService";
import { KajianBatalService, KajianBatal } from "@/services/kajianBatalService";
import { toDateStr } from "@/utils/dates";
import {
  DAYS_ORDER,
  JS_DAY_TO_HARI,
  extractDayName,
  parsePekanNumbers,
  parseStartMinutes,
  extractTimeSnippetFromText,
  isTimePassedToday,
  resolveKajianForFlyer,
  getUpcomingConfirmedFlyers,
} from "@/utils/flyerMatcher";

/**
 * Logika jadwal kajian bersama — dipakai Beranda, Kalender, Chatbot, dan
 * pengingat (notifikasi) agar semuanya sinkron 1 sumber.
 */

export { DAYS_ORDER, JS_DAY_TO_HARI, extractDayName };

export function groupByDay(kajian: Kajian[]): Record<string, Kajian[]> {
  const groups: Record<string, Kajian[]> = {};
  for (const d of DAYS_ORDER) groups[d] = [];
  for (const k of kajian) {
    const day = extractDayName(k.hari);
    if (groups[day]) groups[day].push(k);
  }
  return groups;
}

/** Cek apakah kajian cocok secara jadwal rutin (hari + pekan) pada tanggal tertentu */
export function isRoutineKajianOnDate(kajian: Kajian, date: Date): boolean {
  const status = kajian.status as string;
  if (status === "nonaktif" || status === "selesai") return false;

  const dayName = JS_DAY_TO_HARI[date.getDay()];
  const kajianDay = extractDayName(kajian.hari);
  if (kajianDay !== dayName) return false;

  const pekanNums = parsePekanNumbers(kajian.hari);
  if (pekanNums.length === 1 && pekanNums[0] === 0) return true;
  const weekNum = Math.ceil(date.getDate() / 7);
  return pekanNums.includes(weekNum);
}

/**
 * Cek apakah kajian aktif pada tanggal tertentu (cocok jadwal rutin ATAU ada flyer yang
 * benar-benar terpetakan ke kajian ini pada tanggal tersebut).
 */
export function isKajianOnDate(
  kajian: Kajian,
  date: Date,
  flyers: Flyer[] = [],
  allKajian?: Kajian[]
): boolean {
  const status = kajian.status as string;
  if (status === "nonaktif" || status === "selesai") return false;

  const dateStr = toDateStr(date);
  const dateFlyers = flyers.filter((f) => f.tanggal_berlaku?.slice(0, 10) === dateStr);
  if (dateFlyers.length > 0) {
    if (allKajian && allKajian.length > 0) {
      const matched = dateFlyers.some((f) => resolveKajianForFlyer(f, allKajian)?.id === kajian.id);
      if (matched) return true;
    } else {
      const dayName = JS_DAY_TO_HARI[date.getDay()];
      const kajianDay = extractDayName(kajian.hari);
      const matched = dateFlyers.some((f) => f.kajian_id === kajian.id && kajianDay === dayName);
      if (matched) return true;
    }
  }

  return isRoutineKajianOnDate(kajian, date);
}

export function isKajianPassedToday(waktu: string): boolean {
  return isTimePassedToday(waktu);
}

/** Ambil keterangan waktu dari flyer jika ada pada tanggal itu */
export function extractTimeFromFlyer(
  kajian: Kajian,
  date: Date,
  flyers: Flyer[],
  allKajian?: Kajian[]
): string | null {
  const dateStr = toDateStr(date);
  const dateFlyers = flyers.filter((f) => f.tanggal_berlaku?.slice(0, 10) === dateStr);
  const matchingFlyer =
    allKajian && allKajian.length > 0
      ? dateFlyers.find((f) => resolveKajianForFlyer(f, allKajian)?.id === kajian.id)
      : dateFlyers.find((f) => f.kajian_id === kajian.id);

  if (matchingFlyer?.keterangan) {
    return extractTimeSnippetFromText(matchingFlyer.keterangan);
  }
  return null;
}

/** Jam mulai (menit sejak 00:00) untuk pengurutan */
export function getStartMinutes(waktu: string): number {
  return parseStartMinutes(waktu);
}

export function getStartTime(waktu: string): { hour: number; minute: number } | null {
  const m = getStartMinutes(waktu);
  if (m === 9999) return null;
  return { hour: Math.floor(m / 60), minute: m % 60 };
}

/** Cari kajian terdekat — prioritas flyer aktif terbaru, fallback ke jadwal rutin 14 hari */
export function findNearestKajian(allKajian: Kajian[], flyers: Flyer[] = []): Kajian {
  const res = findNearestKajianWithDate(allKajian, flyers);
  if (res) return res.kajian;
  return allKajian.find((k) => k.status === "aktif") ?? allKajian[0];
}

/**
 * Hitung timestamp jadwal kajian untuk sebuah flyer (dalam ms).
 * Urutan flyer DESCENDING: jadwal paling akhir/terbaru (misal Ahad) selalu paling kiri,
 * lalu di kanannya Sabtu, Jumat, Kamis, Rabu, dst. (semakin ke kanan semakin jauh/lama harinya).
 */
export function getFlyerSortTimestamp(flyer: Flyer, allKajian: Kajian[], allFlyers: Flyer[]): number {
  const kajian = resolveKajianForFlyer(flyer, allKajian);

  // 1. Jika flyer punya tanggal_berlaku spesifik (YYYY-MM-DD)
  if (flyer.tanggal_berlaku) {
    const parts = flyer.tanggal_berlaku.slice(0, 10).split("-").map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      const [y, m, d] = parts;
      const mins = getStartMinutes(
        extractTimeSnippetFromText(flyer.keterangan) || kajian?.waktu || ""
      );
      const hh = mins < 1440 ? Math.floor(mins / 60) : 8;
      const mm = mins < 1440 ? mins % 60 : 0;
      return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
    }
  }

  // 2. Jika tidak ada tanggal_berlaku, cocokkan jadwal kajian terdekat sejak flyer dibuat
  const baseDate = flyer.created_at ? new Date(flyer.created_at) : new Date();
  if (kajian) {
    for (let offset = 0; offset < 14; offset++) {
      const date = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
      if (!isKajianOnDate(kajian, date, allFlyers, allKajian)) continue;
      const mins = getStartMinutes(
        extractTimeSnippetFromText(flyer.keterangan) || kajian.waktu
      );
      const hh = mins < 1440 ? Math.floor(mins / 60) : 8;
      const mm = mins < 1440 ? mins % 60 : 0;
      return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hh, mm, 0, 0).getTime();
    }
  }

  // 3. Fallback: gunakan created_at
  return new Date(flyer.created_at).getTime();
}

export function sortFlyersBySchedule(flyers: Flyer[], allKajian: Kajian[]): Flyer[] {
  return [...flyers].sort((a, b) => {
    const diff =
      getFlyerSortTimestamp(b, allKajian, flyers) -
      getFlyerSortTimestamp(a, allKajian, flyers);
    if (diff !== 0) return diff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function findNearestKajianWithDate(
  allKajian: Kajian[],
  flyers: Flyer[] = []
): { kajian: Kajian; date: Date } | null {
  // Prioritaskan kajian yang terkonfirmasi flyer terbaru
  const confirmed = getUpcomingConfirmedFlyers(flyers, allKajian, [], 30).filter(
    (ev) => !ev.batalInfo && ev.kajian
  );
  if (confirmed.length > 0 && confirmed[0].kajian) {
    return { kajian: confirmed[0].kajian, date: confirmed[0].date };
  }

  const now = new Date();
  for (let offset = 0; offset < 14; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const candidates: { kajian: Kajian; startMinutes: number }[] = [];
    for (const k of allKajian) {
      if (!isKajianOnDate(k, date, flyers, allKajian)) continue;
      const flyerWaktu = extractTimeFromFlyer(k, date, flyers, allKajian);
      const effectiveWaktu = flyerWaktu || k.waktu;
      if (offset === 0 && isKajianPassedToday(effectiveWaktu)) continue;
      candidates.push({ kajian: k, startMinutes: getStartMinutes(effectiveWaktu) });
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.startMinutes - b.startMinutes);
      return { kajian: candidates[0].kajian, date };
    }
  }
  return null;
}

/** N tanggal pertemuan berikutnya untuk satu kajian (mulai hari ini) */
export function getNextOccurrences(
  kajian: Kajian,
  count = 4,
  flyers: Flyer[] = [],
  maxDays = 120,
  allKajian?: Kajian[]
): Date[] {
  const result: Date[] = [];
  const now = new Date();
  for (let offset = 0; offset < maxDays && result.length < count; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (isKajianOnDate(kajian, date, flyers, allKajian)) result.push(date);
  }
  return result;
}

export interface KajianData {
  kajian: Kajian[];
  flyers: Flyer[];
  batal: KajianBatal[];
}

/** Gabungkan kajian rutin (dummy) + kajian tambahan dari Supabase sesuai peran user */
export async function loadAllKajianData(role?: string): Promise<KajianData> {
  const [tambahan, flyers, batal] = await Promise.all([
    KajianTambahanService.getAll().catch(() => [] as any[]),
    FlyerService.getAllFlyers().catch(() => [] as Flyer[]),
    KajianBatalService.getAll().catch(() => [] as KajianBatal[]),
  ]);

  const deletedIds = tambahan.filter((d: any) => d.is_deleted).map((d: any) => d.id);
  const visible = role === "pengajar" || role === "admin" ? tambahan : tambahan.filter((d: any) => d.is_public);
  const custom: Kajian[] = visible
    .filter((d: any) => !d.is_deleted)
    .map(
      (d: any) =>
        ({
          id: d.id,
          judul: d.judul,
          ustadz: d.ustadz,
          waktu: d.waktu,
          hari: d.hari,
          lokasi: d.lokasi,
          status: "aktif",
          kategori: "Kajian Rutin",
          deskripsi: d.deskripsi || "",
          cp_nama: d.cp_nama,
          cp_telepon: d.cp_telepon,
          is_custom: true,
          is_public: d.is_public,
        }) as Kajian
    );
  const customIds = custom.map((c) => c.id);
  const dummy = DUMMY_KAJIAN.filter((d) => !customIds.includes(d.id) && !deletedIds.includes(d.id));
  return { kajian: [...dummy, ...custom], flyers, batal };
}

export interface DayEvent {
  kajian: Kajian;
  waktu: string;
  hasFlyer: boolean;
  isRescheduled: boolean;
  batal?: KajianBatal;
}

/**
 * Semua kajian pada satu tanggal, terurut berdasarkan jam mulai.
 * Flyer pada tanggal tersebut selalu dipetakan lewat `resolveKajianForFlyer` sehingga
 * kajian dari hari lain (mis. Kitabut Tauhid Kamis) tidak nyasar ke hari Ahad.
 */
export function getEventsForDate(date: Date, data: KajianData): DayEvent[] {
  const dateStr = toDateStr(date);

  // Petakan flyer pada tanggal ini ke kajian yang tepat
  const flyerByKajianId: Record<string, Flyer> = {};
  const dateFlyers = [...data.flyers]
    .filter((f) => f.tanggal_berlaku?.slice(0, 10) === dateStr)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  for (const f of dateFlyers) {
    const resolved = resolveKajianForFlyer(f, data.kajian);
    if (resolved && !flyerByKajianId[resolved.id]) {
      flyerByKajianId[resolved.id] = f;
    }
  }

  const events: DayEvent[] = [];
  for (const k of data.kajian) {
    const routineMatch = isRoutineKajianOnDate(k, date);
    const matchingFlyer = flyerByKajianId[k.id];
    if (!routineMatch && !matchingFlyer) continue;

    const flyerWaktu = matchingFlyer ? extractTimeSnippetFromText(matchingFlyer.keterangan) : null;
    const waktu = flyerWaktu || k.waktu;

    const batal = data.batal.find(
      (b) =>
        b.tanggal?.slice(0, 10) === dateStr &&
        (b.kajian_id === k.id || (matchingFlyer && b.kajian_id === matchingFlyer.kajian_id))
    );

    events.push({
      kajian: k,
      waktu,
      hasFlyer: !!matchingFlyer,
      isRescheduled: !!matchingFlyer && !routineMatch,
      batal,
    });
  }

  events.sort((a, b) => getStartMinutes(a.waktu) - getStartMinutes(b.waktu));
  return events;
}
