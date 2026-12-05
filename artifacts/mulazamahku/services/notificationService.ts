import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import * as BackgroundFetch from "expo-background-fetch";
import * as TaskManager from "expo-task-manager";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DUMMY_KAJIAN } from "./dummyData";
import { KajianTambahanService } from "./kajianTambahanService";
import { Flyer, Kajian } from "@/types";
import { BACKGROUND_TASK_NAME } from "./backgroundTaskSetup";
import { getUpcomingConfirmedFlyers } from "@/utils/flyerMatcher";

const LOG_PREFIX = "[NotifService]";
const SENT_IMMEDIATE_KEY = "@mulazamahku_sent_immediate_notifs_v2";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

// expo-notifications weekday: 1=Ahad, 2=Senin, 3=Selasa, 4=Rabu, 5=Kamis, 6=Jumat, 7=Sabtu
const HARI_TO_WEEKDAY: Record<string, number> = {
  ahad: 1,
  senin: 2,
  selasa: 3,
  rabu: 4,
  kamis: 5,
  jumat: 6,
  sabtu: 7,
};

function extractHari(hariStr: string): string | null {
  const lower = hariStr.toLowerCase();
  for (const h of Object.keys(HARI_TO_WEEKDAY)) {
    if (lower.startsWith(h)) return h;
  }
  return null;
}

function extractStartHour(waktu: string): { hour: number; minute: number } | null {
  if (!waktu || waktu.includes("konfirmasi")) return null;
  const match = waktu.match(/(\d{2})[.:](\d{2})/);
  if (match) return { hour: parseInt(match[1], 10), minute: parseInt(match[2], 10) };
  return null;
}

function extractWaktuLabel(waktu: string): string {
  if (!waktu || waktu.includes("konfirmasi")) return "";
  const match = waktu.match(/(\d{2})[.:](\d{2})/);
  if (match) return ` pukul ${match[1]}.${match[2]}`;
  return "";
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("kajian-reminders-v2", {
      name: "Jadwal Kajian",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#C9A227",
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

function getLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isKajianActiveOnDate(kajianHari: string, kajianId: string, date: Date, flyers: Flyer[] = []): boolean {
  // Cek apakah ada flyer (reschedule) yang tanggal berlakunya cocok dengan date ini
  const dateStr = getLocalDateString(date);
  const hasReschedule = flyers.some(f => f.kajian_id === kajianId && f.tanggal_berlaku === dateStr);
  if (hasReschedule) return true;

  const DAYS_ID = ["ahad", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu"];
  const dateWeekday = DAYS_ID[date.getDay()];
  
  const lowerHari = kajianHari.toLowerCase();
  if (!lowerHari.startsWith(dateWeekday)) {
    return false;
  }
  
  // Periksa apakah ada spesifikasi pekan (misal: "Pekan 1 & 3")
  const pekanMatch = kajianHari.match(/pekan\s*([\d\s&,]+)/i);
  if (!pekanMatch) {
    return true; // Jika tidak ada spesifikasi pekan, maka diadakan setiap minggu
  }
  
  const weekNum = Math.ceil(date.getDate() / 7);
  const pekanSpecs = pekanMatch[1]; // misal "1 & 3" atau "2"
  return pekanSpecs.includes(String(weekNum));
}

/**
 * Jadwalkan notifikasi secara cerdas & 100% MENGIKUTI FLYER TERUPDATE:
 * - Patokan utama adalah flyer aktif (tanggal_berlaku >= hari ini & belum lewat)
 * - Jika belum ada flyer, tidak mengirim pengingat jadwal rutin agar tidak salah info
 * - Jika flyer diedit (tanggal/jam/keterangan berubah) atau dihapus, notifikasi lama otomatis dibatalkan
 * - Hanya tambah/hapus notifikasi yang berubah (tidak menghapus semua lalu jadwalkan ulang)
 */
export async function scheduleAllKajianReminders(userRole?: string): Promise<void> {
  if (Platform.OS === "web") return;

  const granted = await requestNotificationPermission();
  if (!granted) {
    console.log(LOG_PREFIX, "Izin notifikasi tidak diberikan");
    return;
  }

  console.log(LOG_PREFIX, "Mulai sinkronisasi notifikasi berbasis flyer terbaru...");

  // ── Kumpulkan data kajian, batal, & flyer ──────────────────────────────
  let allKajian: Kajian[] = [...DUMMY_KAJIAN];
  let flyersList: Flyer[] = [];
  let batalList: any[] = [];

  try {
    const KajianBatalService = require("./kajianBatalService").KajianBatalService;
    batalList = await KajianBatalService.getAll();
  } catch (e) {
    console.log(LOG_PREFIX, "Gagal memuat kajian batal:", e);
  }

  try {
    const customKajianData = await KajianTambahanService.getAll();
    const deletedIds = customKajianData.filter((d) => d.is_deleted).map((d) => d.id);
    const publicCustomKajian = customKajianData
      .filter((d) => !d.is_deleted && (d.is_public || userRole === "admin" || userRole === "pengajar"))
      .map(
        (d) =>
          ({
            id: d.id,
            judul: d.judul,
            ustadz: d.ustadz,
            waktu: d.waktu,
            hari: d.hari,
            lokasi: d.lokasi,
            status: "aktif",
          }) as Kajian
      );

    const customIds = publicCustomKajian.map((c) => c.id);
    const filteredDummy = allKajian.filter(
      (d) => !customIds.includes(d.id) && !deletedIds.includes(d.id)
    );
    allKajian = [...filteredDummy, ...publicCustomKajian];
  } catch (e) {
    console.log(LOG_PREFIX, "Gagal memuat custom kajian:", e);
  }

  try {
    const FlyerService = require("./flyerService").FlyerService;
    flyersList = await FlyerService.getAllFlyers();
  } catch (e) {
    console.log(LOG_PREFIX, "Gagal memuat flyers:", e);
  }

  // ── Ambil daftar immediate notif yang sudah pernah dikirim (dedup) ────
  let sentImmediateIds = new Set<string>();
  try {
    const raw = await AsyncStorage.getItem(SENT_IMMEDIATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) sentImmediateIds = new Set(parsed);
    }
  } catch {}

  // ── Ambil notifikasi yang sudah terjadwal ──────────────────────────────
  const existingNotifs = await Notifications.getAllScheduledNotificationsAsync();
  const existingIds = new Set(existingNotifs.map((n) => n.identifier));
  console.log(LOG_PREFIX, `Notifikasi terjadwal saat ini: ${existingIds.size}`);

  // ── Hitung notifikasi HANYA dari flyer aktif yang terkonfirmasi ────────
  const confirmedEvents = getUpcomingConfirmedFlyers(flyersList, allKajian, batalList, 30);
  console.log(LOG_PREFIX, `Flyer kajian aktif ditemukan: ${confirmedEvents.length}`);

  const desiredNotifs = new Map<
    string,
    {
      content: any;
      triggerDate: Date;
    }
  >();

  // Notifikasi H-1 yang waktunya baru saja lewat malam ini — kirim langsung sekali saja
  const immediateNotifs: { id: string; content: any }[] = [];

  for (const ev of confirmedEvents) {
    const kajianId = ev.kajian?.id || ev.flyer.kajian_id;
    const flyerShortId = ev.flyer.id.slice(0, 8);
    const startTag = ev.startTime
      ? `${String(ev.startTime.hour).padStart(2, "0")}${String(ev.startTime.minute).padStart(2, "0")}`
      : "na";
    const waktuLabel = ev.startTime
      ? ` pukul ${String(ev.startTime.hour).padStart(2, "0")}.${String(ev.startTime.minute).padStart(2, "0")} WIB`
      : "";
    const statusTag = ev.batalInfo ? "batal" : "aktif";

    if (!ev.batalInfo && ev.startTime) {
      // ── Reminder H-3 jam ─────────────────────────────────────────────
      const h3Time = new Date(ev.date.getTime());
      h3Time.setHours(ev.startTime.hour, ev.startTime.minute, 0, 0);
      h3Time.setMinutes(h3Time.getMinutes() - 180);

      if (h3Time.getTime() > Date.now()) {
        const id = `kajian-fl-${flyerShortId}-${ev.dateStr}-${startTag}-${statusTag}-h3jam`;
        desiredNotifs.set(id, {
          content: {
            title: "⏰ Kajian 3 Jam Lagi!",
            body: `"${ev.judul}" di ${ev.lokasi}${waktuLabel}. Jangan lupa hadir!`,
            data: { kajianId, flyerId: ev.flyer.id, reminderType: "h3jam", dateStr: ev.dateStr },
            sound: true,
            channelId: "kajian-reminders-v2",
          },
          triggerDate: h3Time,
        });
      }

      // ── Reminder H-30 menit ──────────────────────────────────────────
      const h30mTime = new Date(ev.date.getTime());
      h30mTime.setHours(ev.startTime.hour, ev.startTime.minute, 0, 0);
      h30mTime.setMinutes(h30mTime.getMinutes() - 30);

      if (h30mTime.getTime() > Date.now()) {
        const id = `kajian-fl-${flyerShortId}-${ev.dateStr}-${startTag}-${statusTag}-h30m`;
        desiredNotifs.set(id, {
          content: {
            title: "⏳ Kajian 30 Menit Lagi!",
            body: `"${ev.judul}" segera dimulai di ${ev.lokasi}${waktuLabel}. Segera merapat!`,
            data: { kajianId, flyerId: ev.flyer.id, reminderType: "h30m", dateStr: ev.dateStr },
            sound: true,
            channelId: "kajian-reminders-v2",
          },
          triggerDate: h30mTime,
        });
      }
    }

    // ── Reminder H-1 (sehari sebelumnya, jam 20:00) ─────────────────────
    const h1Time = new Date(ev.date.getTime() - 24 * 60 * 60 * 1000);
    h1Time.setHours(20, 0, 0, 0);

    const h1Content: any = {
      title: ev.batalInfo ? "⚠️ Info Update Kajian" : "📚 Pengingat Kajian Besok",
      body: ev.batalInfo
        ? `Kajian "${ev.judul}" besok DIBATALKAN karena: ${ev.batalInfo.alasan}`
        : `"${ev.judul}" di ${ev.lokasi}${waktuLabel}. Siapkan diri untuk menuntut ilmu!`,
      data: {
        kajianId,
        flyerId: ev.flyer.id,
        reminderType: "h1",
        dateStr: ev.dateStr,
        isCancelled: !!ev.batalInfo,
      },
      sound: true,
      channelId: "kajian-reminders-v2",
    };

    const h1Id = `kajian-fl-${flyerShortId}-${ev.dateStr}-${startTag}-${statusTag}-h1`;
    const h1Diff = h1Time.getTime() - Date.now();

    if (h1Diff > 0) {
      desiredNotifs.set(h1Id, { content: h1Content, triggerDate: h1Time });
    } else if (
      h1Diff > -4 * 60 * 60 * 1000 &&
      !existingIds.has(h1Id) &&
      !sentImmediateIds.has(h1Id)
    ) {
      console.log(
        LOG_PREFIX,
        `H-1 flyer terlewat ${Math.round(-h1Diff / 60000)} menit lalu, kirim langsung: ${ev.judul}`
      );
      immediateNotifs.push({ id: h1Id, content: h1Content });
    }
  }

  console.log(LOG_PREFIX, `Notifikasi flyer yang seharusnya dijadwalkan: ${desiredNotifs.size}`);

  // ── Hapus notifikasi lama (rutin maupun flyer yg sudah berubah/dihapus) ─
  let cancelledCount = 0;
  for (const existingId of existingIds) {
    if (existingId.startsWith("kajian-") && !desiredNotifs.has(existingId)) {
      await Notifications.cancelScheduledNotificationAsync(existingId);
      cancelledCount++;
    }
  }
  console.log(LOG_PREFIX, `Notifikasi dibatalkan: ${cancelledCount}`);

  // ── Jadwalkan notifikasi baru yang belum ada ──────────────────────────
  let scheduledCount = 0;
  let errorCount = 0;
  for (const [id, notif] of desiredNotifs) {
    if (!existingIds.has(id)) {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: id,
          content: notif.content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: notif.triggerDate,
          },
        });
        scheduledCount++;
      } catch (e) {
        errorCount++;
        console.warn(LOG_PREFIX, `Gagal jadwalkan notifikasi ${id}:`, e);
      }
    }
  }

  // ── Kirim notifikasi H-1 malam ini yang baru saja terlewat ────────────
  let immediateCount = 0;
  for (const imm of immediateNotifs) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: imm.id,
        content: imm.content,
        trigger: null,
      });
      sentImmediateIds.add(imm.id);
      immediateCount++;
    } catch (e) {
      errorCount++;
      console.warn(LOG_PREFIX, `Gagal kirim immediate notifikasi ${imm.id}:`, e);
    }
  }

  if (immediateCount > 0) {
    try {
      const trimmed = Array.from(sentImmediateIds).slice(-50);
      await AsyncStorage.setItem(SENT_IMMEDIATE_KEY, JSON.stringify(trimmed));
    } catch {}
  }

  console.log(
    LOG_PREFIX,
    `Selesai! Dijadwalkan: ${scheduledCount}, Immediate: ${immediateCount}, Error: ${errorCount}, Total aktif: ${desiredNotifs.size}`
  );
}

export async function cancelAllKajianReminders(): Promise<void> {
  if (Platform.OS === "web") return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// ── Debug: Lihat semua notifikasi yang sudah terjadwal ─────────────────
export async function debugListScheduledNotifications(): Promise<string> {
  if (Platform.OS === "web") return "Web: notifikasi tidak didukung";
  
  const notifs = await Notifications.getAllScheduledNotificationsAsync();
  if (notifs.length === 0) return "Tidak ada notifikasi terjadwal.";
  
  const lines = notifs
    .sort((a, b) => {
      const dateA = (a.trigger as any)?.value ?? 0;
      const dateB = (b.trigger as any)?.value ?? 0;
      return dateA - dateB;
    })
    .map(n => {
      const triggerDate = (n.trigger as any)?.value 
        ? new Date((n.trigger as any).value).toLocaleString("id-ID") 
        : "unknown";
      return `• ${n.identifier}\n  → ${n.content.title}\n  → ${triggerDate}`;
    });
  
  return `Total: ${notifs.length} notifikasi\n\n${lines.join("\n\n")}`;
}

/**
 * Kirim notifikasi test langsung (muncul dalam 3 detik).
 * Untuk verifikasi apakah sistem notifikasi berfungsi.
 */
export async function sendTestNotification(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  try {
    const granted = await requestNotificationPermission();
    if (!granted) {
      console.log(LOG_PREFIX, "Test notif: izin tidak diberikan");
      return false;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: "test-notif-" + Date.now(),
      content: {
        title: "🔔 Test Notifikasi Berhasil!",
        body: "Alhamdulillah, notifikasi berfungsi dengan baik di perangkat ini.",
        sound: true,
        channelId: "kajian-reminders-v2",
      } as any,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 3000), // 3 detik dari sekarang
      },
    });

    console.log(LOG_PREFIX, "Test notifikasi dijadwalkan (3 detik lagi)");
    return true;
  } catch (e) {
    console.error(LOG_PREFIX, "Gagal kirim test notifikasi:", e);
    return false;
  }
}

// ══════════════════════════════════════════════════════════════════════════
// BACKGROUND FETCH REGISTRATION
// defineTask() sudah dipanggil di backgroundTaskSetup.ts (top-level).
// Fungsi ini hanya mendaftarkan task ke BackgroundFetch scheduler.
// ══════════════════════════════════════════════════════════════════════════

/**
 * Daftarkan background task untuk menjadwalkan notifikasi secara berkala.
 * Panggil SEKALI saat app pertama kali dibuka (misal di _layout.tsx).
 *
 * Interval: 6 jam (21600 detik)
 * - Cukup sering untuk menangkap perubahan jadwal kajian
 * - Cukup jarang agar tidak di-throttle oleh Android Doze / iOS Background App Refresh
 *
 * stopOnTerminate: false → Task tetap terdaftar walau app di-force-close
 * startOnBoot: true → Task didaftarkan ulang setelah device restart
 */
export async function registerBackgroundNotificationTask(): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
    if (isRegistered) {
      console.log(LOG_PREFIX, "Background task sudah terdaftar.");
      return;
    }

    await BackgroundFetch.registerTaskAsync(BACKGROUND_TASK_NAME, {
      minimumInterval: 6 * 60 * 60, // 6 jam — ramah baterai, tidak di-throttle OS
      stopOnTerminate: false,        // Tetap jalan walau app ditutup
      startOnBoot: true,             // Jalan ulang setelah HP restart
    });
    
    console.log(LOG_PREFIX, "Background task berhasil didaftarkan! (interval: 6 jam)");
  } catch (e) {
    console.warn(LOG_PREFIX, "Gagal mendaftarkan background task:", e);
  }
}
