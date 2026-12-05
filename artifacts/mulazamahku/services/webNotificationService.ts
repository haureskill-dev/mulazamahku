/**
 * Web Notification Service — mendukung notifikasi browser (seperti WA Web / QLC).
 * Selalu tersinkronisasi dengan flyer kajian terupdate sebagai patokan real-time.
 */
import { Platform } from "react-native";
import { Flyer, Kajian } from "@/types";
import { getUpcomingConfirmedFlyers } from "@/utils/flyerMatcher";

const STORAGE_KEY = "@mulazamahku_web_notif_asked";
const SENT_STORAGE_PREFIX = "@mulazamahku_web_notif_sent_";

let scheduledTimers: ReturnType<typeof setTimeout>[] = [];

function wasSent(key: string): boolean {
  try {
    return localStorage.getItem(SENT_STORAGE_PREFIX + key) === "1";
  } catch {
    return false;
  }
}

function markSent(key: string): void {
  try {
    localStorage.setItem(SENT_STORAGE_PREFIX + key, "1");
  } catch {}
}

export const WebNotificationService = {
  isSupported(): boolean {
    return Platform.OS === "web" && typeof window !== "undefined" && "Notification" in window;
  },

  getPermission(): NotificationPermission | "unsupported" {
    if (!this.isSupported()) return "unsupported";
    return Notification.permission;
  },

  async requestPermission(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      const permission = await Notification.requestPermission();
      try {
        localStorage.setItem(STORAGE_KEY, "true");
      } catch {}
      return permission === "granted";
    } catch (e) {
      console.warn("[WebNotif] Gagal meminta izin notifikasi:", e);
      return false;
    }
  },

  async maybeRequestOnFirstVisit(): Promise<void> {
    if (!this.isSupported()) return;
    try {
      if (Notification.permission === "default") {
        setTimeout(async () => {
          await this.requestPermission();
        }, 1500);
      }
    } catch {}
  },

  notify(title: string, body: string, data?: any): boolean {
    if (!this.isSupported()) return false;
    if (Notification.permission !== "granted") return false;
    try {
      const notif = new Notification(title, {
        body,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        data,
      });
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
      return true;
    } catch (e) {
      console.warn("[WebNotif] Gagal memicu notifikasi:", e);
      return false;
    }
  },

  clearScheduledTimers(): void {
    for (const t of scheduledTimers) {
      clearTimeout(t);
    }
    scheduledTimers = [];
  },

  /**
   * Sinkronkan pengingat browser (H-1 jam 20:00, H-3 jam, H-30 menit)
   * HANYA berdasarkan flyer kajian terupdate.
   */
  syncFlyerReminders(flyers: Flyer[], allKajian: Kajian[], batalList: any[] = []): void {
    if (!this.isSupported() || Notification.permission !== "granted") return;

    this.clearScheduledTimers();

    const confirmedEvents = getUpcomingConfirmedFlyers(flyers, allKajian, batalList, 7);
    const now = Date.now();
    const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000; // Jadwalkan dalam rentang 24 jam ke depan

    const scheduleOrFire = (
      dedupKey: string,
      triggerAtMs: number,
      graceWindowMs: number,
      title: string,
      body: string,
      data: any
    ) => {
      if (wasSent(dedupKey)) return;
      const diff = triggerAtMs - now;

      if (diff > 0 && diff <= MAX_TIMEOUT_MS) {
        const timer = setTimeout(() => {
          if (!wasSent(dedupKey)) {
            if (this.notify(title, body, data)) markSent(dedupKey);
          }
        }, diff);
        scheduledTimers.push(timer);
      } else if (diff <= 0 && diff > -graceWindowMs) {
        if (this.notify(title, body, data)) markSent(dedupKey);
      }
    };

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

      // H-1 (sehari sebelumnya jam 20:00)
      const h1Time = new Date(ev.date.getTime() - 24 * 60 * 60 * 1000);
      h1Time.setHours(20, 0, 0, 0);
      scheduleOrFire(
        `${flyerShortId}_${ev.dateStr}_${startTag}_${statusTag}_h1`,
        h1Time.getTime(),
        4 * 60 * 60 * 1000,
        ev.batalInfo ? "⚠️ Info Update Kajian" : "📚 Pengingat Kajian Besok",
        ev.batalInfo
          ? `Kajian "${ev.judul}" besok DIBATALKAN karena: ${ev.batalInfo.alasan}`
          : `"${ev.judul}" di ${ev.lokasi}${waktuLabel}. Siapkan diri untuk menuntut ilmu!`,
        { kajianId, flyerId: ev.flyer.id, reminderType: "h1", dateStr: ev.dateStr }
      );

      if (!ev.batalInfo && ev.startTime) {
        // H-3 jam
        const h3Time = new Date(ev.date.getTime());
        h3Time.setHours(ev.startTime.hour, ev.startTime.minute, 0, 0);
        h3Time.setMinutes(h3Time.getMinutes() - 180);
        scheduleOrFire(
          `${flyerShortId}_${ev.dateStr}_${startTag}_${statusTag}_h3jam`,
          h3Time.getTime(),
          30 * 60 * 1000,
          "⏰ Kajian 3 Jam Lagi!",
          `"${ev.judul}" di ${ev.lokasi}${waktuLabel}. Jangan lupa hadir!`,
          { kajianId, flyerId: ev.flyer.id, reminderType: "h3jam", dateStr: ev.dateStr }
        );

        // H-30 menit
        const h30mTime = new Date(ev.date.getTime());
        h30mTime.setHours(ev.startTime.hour, ev.startTime.minute, 0, 0);
        h30mTime.setMinutes(h30mTime.getMinutes() - 30);
        scheduleOrFire(
          `${flyerShortId}_${ev.dateStr}_${startTag}_${statusTag}_h30m`,
          h30mTime.getTime(),
          25 * 60 * 1000,
          "⏳ Kajian 30 Menit Lagi!",
          `"${ev.judul}" segera dimulai di ${ev.lokasi}${waktuLabel}. Segera merapat!`,
          { kajianId, flyerId: ev.flyer.id, reminderType: "h30m", dateStr: ev.dateStr }
        );
      }
    }
  },
};
