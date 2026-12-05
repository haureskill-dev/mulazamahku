import { Flyer, Kajian } from "@/types";

export const DAYS_ORDER = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Ahad"];
// getDay(): 0=Ahad, 1=Senin, 2=Selasa, 3=Rabu, 4=Kamis, 5=Jumat, 6=Sabtu
export const JS_DAY_TO_HARI = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const FLYER_MATCH_STOPWORDS = new Set([
  "masjid", "rumah", "kajian", "rutin", "muslimah", "akhwat", "umum",
  "ustadzah", "rubeya", "litiloly", "ummu", "abdillah", "hafidzahallah",
  "dan", "yang", "untuk", "dari", "dengan", "pada", "hari", "pekan",
  "wib", "selesai", "cilegon", "serang", "banten", "perum", "blok",
  "jalan", "ibu", "vph", "villa", "permata", "hijau", "kitab", "ilmi",
  "ahad", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "imam",
]);

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateStrToLocal(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const datePart = dateStr.slice(0, 10);
  const parts = datePart.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function extractDayName(hari: string): string {
  const lower = (hari || "").toLowerCase().trim();
  for (const d of DAYS_ORDER) {
    if (lower.startsWith(d.toLowerCase())) return d;
  }
  return hari;
}

export function parsePekanNumbers(hari: string): number[] {
  const m = (hari || "").match(/pekan(?:\s*ke[- ]*)?\s*([\d]+(?:\s*(?:&|,|dan|-)\s*\d+)*)/i);
  if (!m) return [0]; // rutin setiap pekan
  const nums = m[1].match(/\d+/g)?.map(Number).filter((n) => !Number.isNaN(n)) ?? [];
  return nums.length > 0 ? nums.sort((a, b) => a - b) : [0];
}

export function parseStartMinutes(waktu?: string | null): number {
  if (!waktu || waktu.toLowerCase().includes("konfirmasi")) return 9999;
  const m = waktu.match(/(\d{1,2})[.:](\d{2})/);
  if (!m) return 9999;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

export function extractTimeSnippetFromText(text?: string | null): string | null {
  if (!text) return null;
  const m = text.match(/(\d{1,2}[.:]\d{2}(?:\s*(?:-|s\/?d\.?|sampai|hingga)\s*(?:\d{1,2}[.:]\d{2}|selesai))?)/i);
  return m ? m[1].trim() : null;
}

export function extractStartHourMinute(waktu?: string | null): { hour: number; minute: number } | null {
  if (!waktu || waktu.toLowerCase().includes("konfirmasi")) return null;
  const snippet = extractTimeSnippetFromText(waktu) || waktu;
  const m = snippet.match(/(\d{1,2})[.:](\d{2})/);
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  const minute = parseInt(m[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function isTimePassedToday(waktu?: string | null, bufferMinutes = 60): boolean {
  if (!waktu || waktu.toLowerCase().includes("konfirmasi")) return false;
  const snippet = extractTimeSnippetFromText(waktu) || waktu;
  const matches = snippet.match(/\d{1,2}[.:]\d{2}/g);
  if (!matches || matches.length === 0) return false;

  const lastTime = matches.length > 1 ? matches[1] : matches[0];
  const [h, m] = lastTime.replace(".", ":").split(":");

  const now = new Date();
  const end = new Date();
  end.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
  end.setMinutes(end.getMinutes() + bufferMinutes);

  return now.getTime() > end.getTime();
}

export function extractMatchTokens(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !FLYER_MATCH_STOPWORDS.has(t));
}

function scoreKajianAgainstFlyer(k: Kajian, flyerWords: Set<string>, flyerStartMin: number): number {
  let score = 0;
  for (const tok of extractMatchTokens(k.lokasi)) {
    if (flyerWords.has(tok)) score += 3;
  }
  for (const tok of extractMatchTokens(k.judul)) {
    if (flyerWords.has(tok)) score += 2;
  }
  if (flyerStartMin !== 9999 && parseStartMinutes(k.waktu) === flyerStartMin) {
    score += 2;
  }
  return score;
}

/**
 * Cocokkan satu flyer ke kajian yang paling tepat:
 * 1) Direct match `f.kajian_id` jika hari kajiannya sama dengan hari `tanggal_berlaku`.
 * 2) Jika tidak cocok hari (mis. salah pilih kajian saat upload), cocokkan lokasi/judul/jam di hari yg sama.
 * 3) Jika masih tidak ada (mis. reschedule sah ke hari lain), kembalikan kajian berdasar `f.kajian_id`.
 */
export function resolveKajianForFlyer(flyer: Flyer, allKajian: Kajian[]): Kajian | null {
  const fDate = parseDateStrToLocal(flyer.tanggal_berlaku);
  const flyerDay = fDate ? JS_DAY_TO_HARI[fDate.getDay()] : null;

  const direct = allKajian.find((k) => k.id === flyer.kajian_id) ?? null;
  if (direct && (!flyerDay || extractDayName(direct.hari) === flyerDay)) {
    return direct;
  }

  if (flyerDay && flyer.keterangan) {
    const sameDayKajian = allKajian.filter((k) => extractDayName(k.hari) === flyerDay);
    const flyerWords = new Set(
      flyer.keterangan
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean)
    );
    const flyerTime = extractTimeSnippetFromText(flyer.keterangan);
    const flyerStartMin = flyerTime ? parseStartMinutes(flyerTime) : 9999;

    let bestKajian: Kajian | null = null;
    let bestScore = 0;
    for (const k of sameDayKajian) {
      const s = scoreKajianAgainstFlyer(k, flyerWords, flyerStartMin);
      if (s > bestScore) {
        bestScore = s;
        bestKajian = k;
      }
    }
    if (bestKajian && bestScore >= 4) {
      return bestKajian;
    }
  }

  return direct;
}

/**
 * Petakan flyer aktif yang jatuh pada `day` (>= todayStr & belum lewat) ke kajian yang tepat di `items`.
 */
export function buildActiveFlyerMapForDay(
  day: string,
  items: Kajian[],
  flyers: Flyer[],
  batalIds: Set<string>,
  todayStr: string
): Record<string, Flyer> {
  const result: Record<string, Flyer> = {};
  const activeItems = items.filter((k) => !batalIds.has(k.id));
  if (activeItems.length === 0) return result;

  const dayFlyers = flyers.filter((f) => {
    if (!f.tanggal_berlaku) return false;
    const datePart = f.tanggal_berlaku.slice(0, 10);
    if (datePart < todayStr) return false;
    const fDate = parseDateStrToLocal(datePart);
    if (!fDate) return false;
    return JS_DAY_TO_HARI[fDate.getDay()] === day;
  });

  const unmatchedFlyers: Flyer[] = [];

  for (const f of dayFlyers) {
    const directKajian = activeItems.find((k) => k.id === f.kajian_id);
    if (directKajian) {
      const datePart = f.tanggal_berlaku!.slice(0, 10);
      const effWaktu = extractTimeSnippetFromText(f.keterangan) || directKajian.waktu;
      if (datePart === todayStr && isTimePassedToday(effWaktu)) continue;
      if (!result[directKajian.id]) result[directKajian.id] = f;
    } else {
      unmatchedFlyers.push(f);
    }
  }

  for (const f of unmatchedFlyers) {
    if (!f.keterangan) continue;
    const datePart = f.tanggal_berlaku!.slice(0, 10);
    const flyerTime = extractTimeSnippetFromText(f.keterangan);
    if (datePart === todayStr && flyerTime && isTimePassedToday(flyerTime)) continue;

    const flyerWords = new Set(
      f.keterangan
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean)
    );
    const flyerStartMin = flyerTime ? parseStartMinutes(flyerTime) : 9999;

    let bestKajian: Kajian | null = null;
    let bestScore = 0;

    for (const k of activeItems) {
      if (result[k.id]) continue;
      const score = scoreKajianAgainstFlyer(k, flyerWords, flyerStartMin);
      if (score > bestScore) {
        bestScore = score;
        bestKajian = k;
      }
    }

    if (bestKajian && bestScore >= 4) {
      const effWaktu = flyerTime || bestKajian.waktu;
      if (datePart === todayStr && isTimePassedToday(effWaktu)) continue;
      result[bestKajian.id] = f;
    }
  }

  return result;
}

export interface ResolvedFlyerEvent {
  flyer: Flyer;
  dateStr: string;
  date: Date;
  kajian: Kajian | null;
  judul: string;
  lokasi: string;
  waktuText: string;
  startTime: { hour: number; minute: number } | null;
  batalInfo: any | null;
}

function extractFallbackLokasi(keterangan?: string | null): string {
  if (!keterangan) return "Lokasi sesuai flyer";
  const m = keterangan.match(/(?:🕌|tempat|lokasi)\s*:?\s*([^\n]+)/i);
  if (m && m[1]?.trim()) return m[1].replace(/\*/g, "").trim();
  return "Lokasi sesuai flyer";
}

function extractFallbackJudul(keterangan?: string | null): string {
  if (!keterangan) return "Kajian Mulazamah";
  const m = keterangan.match(/(?:tema|materi|pembahasan|judul)\s*:?\s*([^\n]+)/i);
  if (m && m[1]?.trim()) return m[1].replace(/[*_]/g, "").trim();
  return "Kajian Mulazamah";
}

/**
 * Daftar semua kajian yang TERKONFIRMASI oleh flyer aktif (>= hari ini, belum lewat, max `maxDaysAhead` hari ke depan).
 * Menjadi sumber utama (single source of truth) untuk Notifikasi (HP & Web) dan Kajian Terdekat.
 */
export function getUpcomingConfirmedFlyers(
  flyers: Flyer[],
  allKajian: Kajian[],
  batalList: any[] = [],
  maxDaysAhead = 30
): ResolvedFlyerEvent[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = getLocalDateStr(todayStart);
  const maxDate = new Date(todayStart.getTime() + maxDaysAhead * 24 * 60 * 60 * 1000);
  const maxDateStr = getLocalDateStr(maxDate);

  // Urutkan flyer dari yang terbaru dibuat agar dedup mempertahankan versi terbaru
  const sortedNewest = [...flyers].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const seenKeys = new Set<string>();
  const events: ResolvedFlyerEvent[] = [];

  for (const flyer of sortedNewest) {
    if (!flyer.tanggal_berlaku) continue;
    const dateStr = flyer.tanggal_berlaku.slice(0, 10);
    if (dateStr < todayStr || dateStr > maxDateStr) continue;

    const date = parseDateStrToLocal(dateStr);
    if (!date) continue;

    const kajian = resolveKajianForFlyer(flyer, allKajian);
    const dedupKey = `${kajian?.id || flyer.id}::${dateStr}`;
    if (seenKeys.has(dedupKey)) continue;

    const flyerTime = extractTimeSnippetFromText(flyer.keterangan);
    const waktuText = flyerTime || kajian?.waktu || "";
    if (dateStr === todayStr && isTimePassedToday(waktuText)) continue;

    seenKeys.add(dedupKey);

    const batalInfo =
      batalList.find(
        (b) =>
          b.tanggal?.slice(0, 10) === dateStr &&
          (b.kajian_id === kajian?.id || b.kajian_id === flyer.kajian_id)
      ) ?? null;

    events.push({
      flyer,
      dateStr,
      date,
      kajian,
      judul: kajian?.judul?.trim() || extractFallbackJudul(flyer.keterangan),
      lokasi: kajian?.lokasi?.trim() || extractFallbackLokasi(flyer.keterangan),
      waktuText,
      startTime: extractStartHourMinute(waktuText),
      batalInfo,
    });
  }

  // Urutkan kronologis: tanggal terdekat dulu, lalu jam mulai paling awal
  events.sort((a, b) => {
    if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
    const minA = a.startTime ? a.startTime.hour * 60 + a.startTime.minute : 9999;
    const minB = b.startTime ? b.startTime.hour * 60 + b.startTime.minute : 9999;
    return minA - minB;
  });

  return events;
}
