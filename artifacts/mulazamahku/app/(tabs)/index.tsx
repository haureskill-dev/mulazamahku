import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import React, { useMemo, useState, useCallback, useRef, useEffect } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  Alert,
  Modal,
  Animated,
  Image as RNImage,
  TextInput,
} from "react-native";
import * as Updates from "expo-updates";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MosqueDecoration } from "@/components/MosqueDecoration";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useNotes } from "@/context/NotesContext";
import { DUMMY_KAJIAN, PENGAJAR_PROFILES } from "@/services/dummyData";
import { Kajian, Flyer } from "@/types";
import { FlyerService } from "@/services/flyerService";
import { KajianTambahanService } from "@/services/kajianTambahanService";
import { scheduleAllKajianReminders } from "@/services/notificationService";
import { Image } from "expo-image";
import { WebPullToRefresh } from "@/components/WebPullToRefresh";
import { FullCalendarModal } from "@/components/FullCalendarModal";
import { FloatingScrollParchment } from "@/components/FloatingScrollParchment";
import { MulazamahChatbotModal } from "@/components/MulazamahChatbotModal";
import { formatHijri, formatMasehi } from "@/utils/dates";
import { sortFlyersBySchedule } from "@/utils/kajianSchedule";
import { WebNotificationService } from "@/services/webNotificationService";
import { setThemeMode } from "@/services/themeStore";

const DAYS_ORDER = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Ahad"];

// Mapping JS getDay() → nama hari Indonesia
// getDay(): 0=Ahad, 1=Senin, 2=Selasa, 3=Rabu, 4=Kamis, 5=Jumat, 6=Sabtu
const JS_DAY_TO_HARI = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function extractDayName(hari: string): string {
  const lower = hari.toLowerCase();
  for (const d of DAYS_ORDER) {
    if (lower.startsWith(d.toLowerCase())) return d;
  }
  return hari;
}

function parsePekanNumbers(hari: string): number[] {
  const m = hari.match(/pekan(?:\s*ke[- ]*)?\s*([\d]+(?:\s*(?:&|,|dan|-)\s*\d+)*)/i);
  if (!m) return [0]; // rutin setiap pekan
  const nums = m[1].match(/\d+/g)?.map(Number).filter((n) => !Number.isNaN(n)) ?? [];
  return nums.length > 0 ? nums.sort((a, b) => a - b) : [0];
}

function parseStartMinutes(waktu: string): number {
  const m = waktu.match(/(\d{1,2})[.:](\d{2})/);
  if (!m) return 9999; // misal "(masih konfirmasi)"
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function groupByDay(kajian: Kajian[]): Record<string, Kajian[]> {
  const groups: Record<string, Kajian[]> = {};
  for (const d of DAYS_ORDER) groups[d] = [];
  for (const k of kajian) {
    const day = extractDayName(k.hari);
    if (groups[day]) groups[day].push(k);
  }
  // Urutkan per hari: mulai dari pekan 1, 2, 3, 4, dst., lalu jam mulai paling awal
  for (const d of DAYS_ORDER) {
    groups[d].sort((a, b) => {
      const pa = parsePekanNumbers(a.hari);
      const pb = parsePekanNumbers(b.hari);
      if (pa[0] !== pb[0]) return pa[0] - pb[0];
      if ((pa[1] ?? 0) !== (pb[1] ?? 0)) return (pa[1] ?? 0) - (pb[1] ?? 0);
      return parseStartMinutes(a.waktu) - parseStartMinutes(b.waktu);
    });
  }
  return groups;
}

/** Konversi "Pekan 1 & 3" → "P1 & P3", "Pekan 2" → "P2" */
function shortPekan(pekanStr: string): string {
  return pekanStr.replace(/Pekan\s*/gi, "P");
}

/** Cek apakah kajian aktif pada tanggal tertentu (cocok hari + pekan) */
function isKajianOnDate(kajian: Kajian, date: Date, flyers: Flyer[] = []): boolean {
  // Termasuk status 'akan_datang' agar kajian yang belum rutin tetap ditampilkan
  if ((kajian.status as string) === "nonaktif" || kajian.status === "selesai") return false;

  // Cek apakah ada flyer (reschedule) yang tanggal berlakunya cocok dengan date ini
  const dateStr = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  const hasReschedule = flyers.some(f => f.kajian_id === kajian.id && f.tanggal_berlaku === dateStr);
  if (hasReschedule) return true;

  const dayName = JS_DAY_TO_HARI[date.getDay()];
  const kajianDay = extractDayName(kajian.hari);
  if (kajianDay !== dayName) return false;

  const pekanNums = parsePekanNumbers(kajian.hari);
  if (pekanNums.length === 1 && pekanNums[0] === 0) return true;
  const weekNum = Math.ceil(date.getDate() / 7);
  return pekanNums.includes(weekNum);
}

const FLYER_MATCH_STOPWORDS = new Set([
  "masjid", "rumah", "kajian", "rutin", "muslimah", "akhwat", "umum",
  "ustadzah", "rubeya", "litiloly", "ummu", "abdillah", "hafidzahallah",
  "dan", "yang", "untuk", "dari", "dengan", "pada", "hari", "pekan",
  "wib", "selesai", "cilegon", "serang", "banten", "perum", "blok",
  "jalan", "ibu", "vph", "villa", "permata", "hijau", "kitab", "ilmi",
  "ahad", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "imam",
]);

function extractMatchTokens(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !FLYER_MATCH_STOPWORDS.has(t));
}

function extractTimeSnippetFromText(text?: string | null): string | null {
  if (!text) return null;
  const m = text.match(/(\d{1,2}[.:]\d{2}(?:\s*(?:-|s\/?d\.?|sampai|hingga)\s*\d{1,2}[.:]\d{2})?)/i);
  return m ? m[1] : null;
}

/**
 * Petakan flyer aktif yang jatuh pada `day` (>= todayStr & belum lewat) ke kajian yang tepat di `items`.
 * 1) Utamakan kecocokan langsung `f.kajian_id === k.id` pada hari yang sama.
 * 2) Jika `f.kajian_id` menunjuk kajian di hari lain (mis. salah pilih saat upload flyer),
 *    cocokkan otomatis berdasarkan lokasi, judul, & jam di keterangan flyer pada hari `day`.
 */
function buildActiveFlyerMapForDay(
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
    const parts = datePart.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
    const fDate = new Date(parts[0], parts[1] - 1, parts[2]);
    return JS_DAY_TO_HARI[fDate.getDay()] === day;
  });

  const unmatchedFlyers: Flyer[] = [];

  // Tahap 1: Kecocokan langsung kajian_id pada hari yang sama
  for (const f of dayFlyers) {
    const directKajian = activeItems.find((k) => k.id === f.kajian_id);
    if (directKajian) {
      const datePart = f.tanggal_berlaku!.slice(0, 10);
      const effWaktu = extractTimeSnippetFromText(f.keterangan) || directKajian.waktu;
      if (datePart === todayStr && isKajianPassedToday(effWaktu)) continue;
      if (!result[directKajian.id]) result[directKajian.id] = f;
    } else {
      unmatchedFlyers.push(f);
    }
  }

  // Tahap 2: Fallback cerdas untuk flyer yang jatuh pada `day` tapi kajian_id-nya tercatat di hari lain
  for (const f of unmatchedFlyers) {
    if (!f.keterangan) continue;
    const datePart = f.tanggal_berlaku!.slice(0, 10);
    const flyerTime = extractTimeSnippetFromText(f.keterangan);
    if (datePart === todayStr && flyerTime && isKajianPassedToday(flyerTime)) continue;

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
      if (score > bestScore) {
        bestScore = score;
        bestKajian = k;
      }
    }

    if (bestKajian && bestScore >= 4) {
      const effWaktu = flyerTime || bestKajian.waktu;
      if (datePart === todayStr && isKajianPassedToday(effWaktu)) continue;
      result[bestKajian.id] = f;
    }
  }

  return result;
}

function isKajianPassedToday(waktu: string): boolean {
  if (!waktu || waktu.includes("konfirmasi")) return false;
  const matches = waktu.match(/\d{2}[.:]\d{2}/g);
  if (!matches || matches.length === 0) return false;

  const lastTime = matches.length > 1 ? matches[1] : matches[0];
  const [h, m] = lastTime.replace(".", ":").split(":");

  const now = new Date();
  const end = new Date();
  end.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);

  // Beri buffer 60 menit setelah jadwal habis/mulai
  end.setMinutes(end.getMinutes() + 60);

  return now.getTime() > end.getTime();
}

/** Ambil waktu mulai dari flyer keterangan jika ada (misal: "08.30 - 09.30 WIB") */
function extractTimeFromFlyer(kajian: Kajian, date: Date, flyers: Flyer[]): string | null {
  const dateStr = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  const matchingFlyer = flyers.find(f => f.kajian_id === kajian.id && f.tanggal_berlaku === dateStr);
  if (matchingFlyer?.keterangan) {
    // Coba ekstrak waktu dari keterangan flyer (format: "08.30 - 09.30 WIB" atau mengandung waktu)
    const timeMatch = matchingFlyer.keterangan.match(/(\d{2})[.:]\s*(\d{2})/);
    if (timeMatch) return matchingFlyer.keterangan;
  }
  return null;
}

/** Ambil jam mulai numerik dari string waktu untuk pengurutan */
function getStartMinutes(waktu: string): number {
  if (!waktu || waktu.includes("konfirmasi")) return 9999;
  const match = waktu.match(/(\d{2})[.:]\s*(\d{2})/);
  if (match) return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  return 9999;
}

/** Cari kajian terdekat dalam 14 hari ke depan — memprioritaskan yang paling awal waktunya */
function findNearestKajian(allKajian: Kajian[], flyers: Flyer[] = []): Kajian {
  const now = new Date();
  for (let offset = 0; offset < 14; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);

    // Kumpulkan SEMUA kajian yang aktif pada tanggal ini
    const candidates: { kajian: Kajian; effectiveWaktu: string; startMinutes: number }[] = [];

    for (const k of allKajian) {
      if (!isKajianOnDate(k, date, flyers)) continue;

      // Gunakan waktu dari flyer jika ada reschedule, kalau tidak pakai waktu asli
      const flyerWaktu = extractTimeFromFlyer(k, date, flyers);
      const effectiveWaktu = flyerWaktu || k.waktu;
      const startMinutes = getStartMinutes(effectiveWaktu);

      // Kalau hari ini, skip jika waktunya sudah lewat
      if (offset === 0) {
        if (isKajianPassedToday(effectiveWaktu)) continue;
      }

      candidates.push({ kajian: k, effectiveWaktu, startMinutes });
    }

    if (candidates.length > 0) {
      // Urutkan berdasarkan waktu mulai (paling awal duluan)
      candidates.sort((a, b) => a.startMinutes - b.startMinutes);
      return candidates[0].kajian;
    }
  }
  return allKajian.find((k) => k.status === "aktif") ?? allKajian[0];
}

const MOTIVASI_QUOTES = [
  "📚 \"Menuntut ilmu itu wajib atas setiap muslim.\" — HR. Ibnu Majah",
  "🌟 \"Barangsiapa menempuh jalan untuk menuntut ilmu, Allah akan memudahkan baginya jalan ke surga.\" — HR. Muslim",
  "💎 \"Ilmu itu lebih baik daripada harta. Ilmu menjagamu, sedangkan harta engkau yang menjaganya.\" — Ali bin Abi Thalib",
  "📖 \"Seorang 'alim yang mengamalkan ilmunya lebih utama dari seribu orang yang beribadah.\" — HR. Ad-Dailami",
  "🕌 \"Duduk bersama ulama lebih baik dari berdiri di hadapan raja.\" — Al-Imam Asy-Syafi'i",
];

import { Easing } from "react-native";

function MarqueeText({ colors, width }: { colors: any; width: number }) {
  const translateX = useRef(new Animated.Value(width)).current;
  const fullText = MOTIVASI_QUOTES.join("      ✦      ");

  // Berikan lebar fix yang sangat besar untuk container teks
  const containerWidth = 6000;

  useEffect(() => {
    translateX.setValue(width);

    const animation = Animated.loop(
      Animated.timing(translateX, {
        toValue: -containerWidth,
        duration: (containerWidth + width) * 12, // kecepatan scroll
        easing: Easing.linear,
        useNativeDriver: false, // MATIKAN native driver agar aman di semua platform web/android
      })
    );

    animation.start();
    return () => animation.stop();
  }, [width]);

  return (
    <View
      style={{
        overflow: "hidden",
        backgroundColor: colors.primary,
        paddingTop: Platform.OS === "web" ? 12 : 12,
        paddingBottom: 12,
        borderBottomWidth: 2,
        borderBottomColor: colors.gold,
      }}
    >
      <Animated.View
        style={{
          flexDirection: "row",
          transform: [{ translateX }],
          width: containerWidth,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12,
            fontFamily: "Inter_500Medium",
            color: "#FFFFFF",
            letterSpacing: 0.3,
          }}
        >
          {fullText}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function BerandaScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, switchRole } = useAuth();
  const { notes } = useNotes();

  const [customKajian, setCustomKajian] = useState<Kajian[]>([]);
  const [batalList, setBatalList] = useState<any[]>([]);

  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  const fetchCustomKajian = useCallback(async () => {
    const data = await KajianTambahanService.getAll();

    // Simpan ID yang sudah dihapus
    const deleted = data.filter(d => d.is_deleted).map(d => d.id);
    setDeletedIds(deleted);

    // Murid hanya boleh melihat yang is_public = true
    const filteredData = (user?.role === "pengajar" || user?.role === "admin")
      ? data
      : data.filter(d => d.is_public);

    const mapped: Kajian[] = filteredData.filter(d => !d.is_deleted).map(d => ({
      id: d.id,
      judul: d.judul,
      ustadz: d.ustadz,
      waktu: d.waktu,
      hari: d.hari,
      lokasi: d.lokasi,
      status: "aktif",
      cp_nama: d.cp_nama,
      cp_telepon: d.cp_telepon,
      is_custom: true,
      is_public: d.is_public
    } as Kajian & { cp_nama?: string; cp_telepon?: string; is_custom?: boolean; is_public?: boolean }));

    setCustomKajian(mapped);
  }, [user?.role]);

  const allKajianList = useMemo(() => {
    const customIds = customKajian.map(c => c.id);
    const filteredDummy = DUMMY_KAJIAN.filter(d => !customIds.includes(d.id) && !deletedIds.includes(d.id));
    return [...filteredDummy, ...customKajian];
  }, [customKajian, deletedIds]);
  const grouped = useMemo(() => groupByDay(allKajianList), [allKajianList]);

  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const sortedFlyers = useMemo(() => {
    return sortFlyersBySchedule(flyers, allKajianList);
  }, [flyers, allKajianList]);
  const highlight = useMemo(() => findNearestKajian(allKajianList, flyers), [allKajianList, flyers]);

  // Cek apakah highlight punya flyer reschedule hari ini/besok untuk menampilkan waktu yang benar
  const highlightEffectiveInfo = useMemo(() => {
    if (!highlight) return null;
    // Cari tanggal kapan kajian ini dijadwalkan terdekat
    const now = new Date();
    for (let offset = 0; offset < 14; offset++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      if (isKajianOnDate(highlight, date, flyers)) {
        if (offset === 0 && isKajianPassedToday(highlight.waktu)) {
          // Cek flyer time juga
          const flyerWaktu = extractTimeFromFlyer(highlight, date, flyers);
          if (flyerWaktu && !isKajianPassedToday(flyerWaktu)) {
            // Flyer time belum lewat
          } else {
            continue;
          }
        }
        const dateStr = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
        const matchingFlyer = flyers.find(f => f.kajian_id === highlight.id && f.tanggal_berlaku === dateStr);
        if (matchingFlyer?.keterangan) {
          // Parse waktu dan lokasi dari keterangan
          const waktuMatch = matchingFlyer.keterangan.match(/(\d{2}[.:]\s*\d{2}\s*-\s*\d{2}[.:]\s*\d{2}\s*(?:WIB)?)/i);
          return {
            waktu: waktuMatch ? waktuMatch[1].trim() : null,
            keterangan: matchingFlyer.keterangan,
            isRescheduled: true,
          };
        }
        return null;
      }
    }
    return null;
  }, [highlight, flyers, allKajianList]);


  const fetchFlyers = useCallback(async () => {
    const data = await FlyerService.getAllFlyers();
    const sorted = [...data].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    setFlyers(sorted);
  }, []);

  const fetchBatal = useCallback(async () => {
    const KajianBatalService = require("@/services/kajianBatalService").KajianBatalService;
    const data = await KajianBatalService.getAll();
    setBatalList(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchFlyers();
      fetchCustomKajian();
      fetchBatal();
      // Notifikasi dijadwalkan di _layout.tsx + background task, tidak perlu di sini
      // agar tidak terus cancel & reschedule setiap kali Beranda difokuskan
    }, [fetchFlyers, fetchCustomKajian, fetchBatal])
  );

  const greeting = () => {
    const h = new Date().getHours();
    if (h >= 4 && h < 11) return "Shabahul Khair";
    if (h >= 11 && h < 15) return "Assalamu'alaikum";
    return "Masa'ul Khair";
  };

  const greetingArabic = () => {
    const h = new Date().getHours();
    if (h >= 4 && h < 11) return "صباح الخير";
    if (h >= 11 && h < 15) return "وعليكم السلام";
    return "مساء الخير";
  };

  const [refreshing, setRefreshing] = useState(false);
  const [imageAspectRatios, setImageAspectRatios] = useState<Record<string, number>>({});
  const [selectedFlyer, setSelectedFlyer] = useState<Flyer | null>(null);
  const [showArsipModal, setShowArsipModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showChatbotModal, setShowChatbotModal] = useState(false);
  const [showStickyDate, setShowStickyDate] = useState(false);

  const calendarKajianData = useMemo(() => ({
    kajian: allKajianList,
    flyers,
    batal: batalList,
  }), [allKajianList, flyers, batalList]);

  const handleSyncNotif = useCallback(async () => {
    if (Platform.OS === "web") {
      const ok = await WebNotificationService.requestPermission();
      if (ok) {
        WebNotificationService.notify(
          "✅ Notifikasi Aktif",
          "Jadwal kajian Mulazamahku berhasil disinkronkan dengan browser Anda!"
        );
      } else {
        alert("Izin notifikasi belum diaktifkan di browser Anda.");
      }
    } else {
      await scheduleAllKajianReminders(user?.role);
      Alert.alert("Tersinkron ✓", "Notifikasi jadwal kajian berhasil disinkronkan ke perangkat!");
    }
  }, [user?.role]);

  useEffect(() => {
    flyers.forEach(f => {
      if (f.image_url && !imageAspectRatios[f.id]) {
        RNImage.getSize(f.image_url, (width, height) => {
          if (width && height) {
            setImageAspectRatios(prev => ({ ...prev, [f.id]: width / height }));
          }
        }, () => { });
      }
    });
  }, [flyers]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFlyers();
    await fetchCustomKajian();

    if (Platform.OS === "web") {
      window.location.reload();
    } else {
      // Sinkronkan notifikasi dengan kajian terbaru dari database
      scheduleAllKajianReminders(user?.role).catch(() => { });

      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (e) {
        // Abaikan error di dev mode
      }
    }
    setRefreshing(false);
  }, [fetchFlyers]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Sticky Tanggal Hari Ini (freeze di atas saat user scroll ke bawah) */}
      {showStickyDate && (
        <LinearGradient
          colors={colors.isDark ? [colors.header, colors.headerAlt] : [colors.primary, colors.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.stickyDateWrap,
            { paddingTop: insets.top + (Platform.OS === "web" ? 8 : 6) },
          ]}
        >
          <Pressable
            onPress={() => {
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowCalendarModal(true);
            }}
            style={({ pressed }) => [styles.stickyDateInner, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View style={[styles.stickyCalendarIcon, { backgroundColor: colors.gold }]}>
                <Feather name="calendar" size={14} color="#1A2744" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stickyDateMasehi} numberOfLines={1}>
                  {formatMasehi(new Date())}
                </Text>
                <Text style={styles.stickyDateHijri} numberOfLines={1}>
                  {formatHijri(new Date())}
                </Text>
              </View>
            </View>
            <View style={styles.stickyRightPill}>
              <Text style={styles.pekanText}>Pekan {Math.ceil(new Date().getDate() / 7)}</Text>
              <View style={styles.stickyRightSep} />
              <Text style={styles.calendarLaunchAction}>Jadwal</Text>
              <Feather name="chevron-right" size={13} color="#F5E6A3" />
            </View>
          </Pressable>
        </LinearGradient>
      )}

      <WebPullToRefresh
        onRefresh={onRefresh}
        refreshing={refreshing}
        primaryColor={colors.primary}
        onScrollOffset={(y) => {
          const next = y > 165;
          if (next !== showStickyDate) setShowStickyDate(next);
        }}
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 90,
        }}
      >
        {/* ── Tulisan Berjalan (Paling Atas) ───────────────────────── */}
        <View style={{ paddingTop: insets.top, backgroundColor: colors.primary }}>
          <MarqueeText colors={colors} width={width} />
        </View>

        {/* ── Header navy (User) ─────────────────────────────────────── */}
        <LinearGradient
          colors={colors.isDark ? [colors.header, colors.headerAlt] : [colors.primary, colors.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.headerSection, { paddingTop: 18 }]}
        >
          <View style={styles.headerTop}>
            <View style={{ alignItems: "center", marginRight: 14 }}>
              <Pressable
                onPress={() => router.push("/(tabs)/profile")}
                style={({ pressed }) => [
                  styles.avatarBtn,
                  { borderColor: colors.gold, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={styles.avatarLetter}>
                  {(user?.nama ?? "M").charAt(0).toUpperCase()}
                </Text>
              </Pressable>
              {user?.role && (
                user.isDeveloper ? (
                  <Pressable
                    onPress={() => {
                      if (Platform.OS !== "web") Haptics.selectionAsync();
                      const order = ["murid", "pengajar", "admin"] as const;
                      const next = order[(order.indexOf(user.role) + 1) % order.length];
                      switchRole(next);
                    }}
                    style={[styles.roleChip, styles.roleChipDev, { borderColor: colors.gold }]}
                  >
                    <Text style={styles.roleChipDevText}>
                      DEV · {user.role} ↻
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.roleChip}>
                    <Text style={styles.roleChipText}>{user.role}</Text>
                  </View>
                )
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.greetingArabic}>{greetingArabic()}</Text>
              <Text style={styles.greetingText}>{greeting()},</Text>
              <Text style={styles.nameText} numberOfLines={1}>{user?.nama ?? "Muslimah"}</Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setThemeMode(colors.isDark ? "light" : "dark");
                }}
                accessibilityRole="button"
                accessibilityLabel={colors.isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
                style={({ pressed }) => [
                  styles.themeToggleBtn,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Feather
                  name={colors.isDark ? "sun" : "moon"}
                  size={17}
                  color={colors.gold}
                />
              </Pressable>

              {(user?.role === "admin" || user?.role === "pengajar") && (
                <Pressable
                  onPress={() => {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    if (PENGAJAR_PROFILES.length > 0) {
                      router.push(`/pengajar/${PENGAJAR_PROFILES[0].id}`);
                    }
                  }}
                  style={({ pressed }) => [styles.headerRightBtn, { opacity: pressed ? 0.75 : 1 }]}
                >
                  <Feather name="user" size={16} color="#FFFFFF" />
                  <Text style={styles.headerRightBtnText}>Pengajar</Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* Real Date Card: Masehi, Pekan & Hijriah -> Klik untuk buka Kalender Bulanan Asli */}
          <Pressable
            onPress={() => {
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowCalendarModal(true);
            }}
            style={({ pressed }) => [
              styles.calendarLaunchCard,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={styles.calendarLaunchLeft}>
              <View style={[styles.calendarLaunchIconWrap, { backgroundColor: colors.gold }]}>
                <Feather name="calendar" size={16} color="#1A2744" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.calendarLaunchMasehi}>{formatMasehi(new Date())}</Text>
                <Text style={styles.calendarLaunchHijri}>
                  {formatHijri(new Date())}
                </Text>
              </View>
            </View>
            <View style={styles.calendarCombinedRight}>
              <Text style={styles.pekanText}>
                Pekan {Math.ceil(new Date().getDate() / 7)}
              </Text>
              <View style={styles.calendarRightDivider} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                <Text style={styles.calendarLaunchAction}>Jadwal</Text>
                <Feather name="chevron-right" size={13} color="#F5E6A3" />
              </View>
            </View>
          </Pressable>

          {/* Total Kajian & Tombol Asisten Admin Otomatis */}
          <View style={styles.totalKajianWrap}>
            <View style={styles.totalKajianPill}>
              <Feather name="book-open" size={12} color={colors.gold} />
              <Text style={styles.totalKajianLabel}>Total Kajian</Text>
              <View style={styles.totalKajianDot} />
              <Text style={[styles.totalKajianNum, { color: colors.gold }]}>{allKajianList.length}</Text>
            </View>

            <Pressable
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowChatbotModal(true);
              }}
              style={({ pressed }) => [
                styles.totalKajianPill,
                {
                  borderColor: "rgba(201,162,39,0.6)",
                  backgroundColor: "rgba(201,162,39,0.2)",
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Feather name="message-circle" size={12} color="#F5E6A3" />
              <Text style={[styles.totalKajianLabel, { color: "#F5E6A3", fontFamily: "Inter_600SemiBold" }]}>
                Asisten Admin
              </Text>
            </Pressable>
          </View>

          {/* Motif silhouette masjid gold di bawah header */}
          <View style={styles.mosqueWrapper}>
            <MosqueDecoration width={width} goldColor={colors.gold} opacity={0.85} />
          </View>
        </LinearGradient>

        {/* ── Konten ──────────────────────────────────────────── */}
        <View style={styles.content}>
          {/* Kajian Terdekat */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Kajian Terdekat</Text>
          </View>

          {(() => {
            const batalHighlightInfo = batalList.find(b => {
              if (b.kajian_id !== highlight.id) return false;
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const bDate = new Date(b.tanggal);
              return bDate >= today;
            });

            return (
              <Pressable
                onPress={() => router.push(`/kajian/${highlight.id}`)}
                style={({ pressed }) => [
                  styles.highlightCard,
                  {
                    borderColor: "rgba(201,162,39,0.4)",
                    opacity: pressed ? 0.92 : 1,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                  },
                ]}
              >
                <LinearGradient
                  colors={colors.isDark ? [colors.header, colors.headerAlt] : [colors.primary, colors.secondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.highlightInner}
                >
                  <View style={styles.highlightTop}>
                    <View style={[styles.highlightBadge, { backgroundColor: "rgba(201,162,39,0.2)", borderColor: "rgba(201,162,39,0.45)", borderWidth: 1 }]}>
                      <Text style={[styles.highlightBadgeText, { color: "#F5E6A3" }]}>{highlight.hari}</Text>
                    </View>
                    <Text style={[styles.highlightTime, { color: "rgba(255,255,255,0.8)" }]}>
                      {highlightEffectiveInfo?.waktu || highlight.waktu}
                    </Text>
                  </View>
                  {highlightEffectiveInfo?.isRescheduled && (
                    <View style={{ backgroundColor: "rgba(201,162,39,0.22)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: "flex-start", marginBottom: 6 }}>
                      <Text style={{ color: "#F5E6A3", fontSize: 10, fontFamily: "Inter_600SemiBold" }}>📌 Jadwal Diperbarui</Text>
                    </View>
                  )}
                  <Text style={[styles.highlightJudul, { color: batalHighlightInfo ? "rgba(255,255,255,0.5)" : "#FFFFFF", textDecorationLine: batalHighlightInfo ? "line-through" : "none" }]}>
                    {highlight.judul}
                  </Text>
                  <Text style={[styles.highlightUstadz, { color: "rgba(255,255,255,0.75)" }]}>
                    {highlight.ustadz}
                  </Text>
                  <View style={styles.highlightMeta}>
                    {batalHighlightInfo ? (
                      <>
                        <Feather name="alert-circle" size={13} color="#FCA5A5" />
                        <Text style={[styles.highlightLoc, { color: "#FCA5A5", fontFamily: "Inter_600SemiBold" }]}>
                          Dibatalkan: {batalHighlightInfo.alasan}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Feather name="map-pin" size={13} color="#E8C766" />
                        <Text style={[styles.highlightLoc, { color: "#F5E6A3" }]}>
                          {highlight.lokasi}
                        </Text>
                      </>
                    )}
                  </View>
                </LinearGradient>
              </Pressable>
            );
          })()}

          {/* Flyer / Poster Kajian */}
          <View style={{ marginBottom: 24 }}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Info & Poster Kajian</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              {(() => {
                // Tampilkan berurutan dari hari & jam kajian terdekat (paling kiri)
                const MAX_VISIBLE = 10;
                const visibleFlyers = sortedFlyers.slice(0, MAX_VISIBLE);
                const archivedFlyers = sortedFlyers.slice(MAX_VISIBLE);

                if (visibleFlyers.length > 0) {
                  const CANVA_CARD_HEIGHT = 200;
                  const flyerCards = visibleFlyers.map((f) => {
                    const ratio = imageAspectRatios[f.id] || 3 / 4;
                    const cardWidth = Math.min(Math.max(Math.round(CANVA_CARD_HEIGHT * ratio), 140), 280);
                    return (
                      <Pressable key={f.id} onPress={() => setSelectedFlyer(f)}>
                        <View
                          style={[
                            styles.flyerCard,
                            {
                              borderColor: colors.border,
                              height: CANVA_CARD_HEIGHT,
                              width: cardWidth,
                              backgroundColor: colors.card,
                              borderRadius: 16,
                              overflow: "hidden",
                            },
                          ]}
                        >
                          <Image
                            source={{ uri: f.image_url }}
                            style={styles.flyerImage}
                            contentFit="cover"
                            transition={200}
                            onLoad={(e) => {
                              if (e.source.width && e.source.height) {
                                setImageAspectRatios(prev => ({
                                  ...prev,
                                  [f.id]: e.source.width / e.source.height
                                }));
                              }
                            }}
                          />
                        </View>
                      </Pressable>
                    );
                  });

                  // Tambahkan kartu "Arsip Flyer" di akhir jika ada flyer lama
                  if (archivedFlyers.length > 0) {
                    flyerCards.push(
                      <Pressable key="arsip-flyer" onPress={() => setShowArsipModal(true)}>
                        <View style={[styles.flyerCard, { borderColor: colors.border, width: 160, height: CANVA_CARD_HEIGHT, borderRadius: 16, justifyContent: "center", alignItems: "center", backgroundColor: colors.card }]}>
                          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.highlight, justifyContent: "center", alignItems: "center", marginBottom: 10 }}>
                            <Feather name="archive" size={20} color={colors.accentText} />
                          </View>
                          <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: "Inter_700Bold", marginBottom: 2 }}>Arsip Flyer</Text>
                          <Text style={{ color: colors.mutedForeground, fontSize: 11, fontFamily: "Inter_400Regular" }}>
                            {archivedFlyers.length} poster lainnya
                          </Text>
                          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, gap: 4 }}>
                            <Text style={{ color: colors.accentText, fontSize: 11, fontFamily: "Inter_600SemiBold" }}>Lihat Semua</Text>
                            <Feather name="chevron-right" size={12} color={colors.accentText} />
                          </View>
                        </View>
                      </Pressable>
                    );
                  }

                  return flyerCards;
                } else {
                  return (
                    <View style={[styles.flyerCard, { borderColor: colors.border, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.02)" }]}>
                      <Feather name="image" size={32} color={colors.mutedForeground} style={{ opacity: 0.5 }} />
                      <Text style={{ color: colors.mutedForeground, marginTop: 8, fontSize: 12, fontFamily: "Inter_500Medium" }}>Belum ada poster</Text>
                    </View>
                  );
                }
              })()}
            </ScrollView>
          </View>

          {/* Tabel Jadwal Kajian - Desain Bento */}
          <View style={[styles.sectionHeader, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Jadwal Lengkap</Text>
            {(user?.role === "pengajar" || user?.role === "admin") && (
              <Pressable
                onPress={() => router.push("/kajian/tambah")}
                style={({ pressed }) => [
                  styles.addScheduleBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 }
                ]}
              >
                <Feather name="plus" size={16} color="#FFF" />
                <Text style={styles.addScheduleBtnText}>Jadwal</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.bentoGrid}>
            {DAYS_ORDER.map((day) => {
              const items = grouped[day];
              if (items.length === 0) return null;

              const isDesktop = width > 600;
              // Header hari dibuat paling menonjol dengan warna gradient, tanpa badge jumlah di kanan
              const dayGradientColors: [string, string] = colors.isDark
                ? [colors.header, colors.headerAlt]
                : [colors.primary, colors.secondary];
              return (
                <View
                  key={day}
                  style={[
                    styles.bentoCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.isDark ? "rgba(217,180,67,0.25)" : colors.border,
                      width: isDesktop ? '48%' : '100%'
                    }
                  ]}
                >
                  <LinearGradient
                    colors={dayGradientColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.bentoHeader}
                  >
                    <View style={[styles.bentoDayAccent, { backgroundColor: colors.gold }]} />
                    <Text style={styles.bentoDayText}>{day}</Text>
                  </LinearGradient>
                  <View style={styles.bentoContent}>
                    {(() => {
                      const nowDate = new Date();
                      const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
                      const todayStr =
                        nowDate.getFullYear() +
                        "-" +
                        String(nowDate.getMonth() + 1).padStart(2, "0") +
                        "-" +
                        String(nowDate.getDate()).padStart(2, "0");
                      const tomorrowDate = new Date(
                        nowDate.getFullYear(),
                        nowDate.getMonth(),
                        nowDate.getDate() + 1
                      );
                      const tomorrowStr =
                        tomorrowDate.getFullYear() +
                        "-" +
                        String(tomorrowDate.getMonth() + 1).padStart(2, "0") +
                        "-" +
                        String(tomorrowDate.getDate()).padStart(2, "0");

                      const batalIds = new Set<string>();
                      for (const b of batalList) {
                        const bDate = new Date(b.tanggal);
                        if (bDate >= todayStart) batalIds.add(b.kajian_id);
                      }

                      // Peta flyer aktif yang jatuh pada hari ini (cocok kajian_id atau fallback lokasi/judul di hari yg sama)
                      const activeFlyerByKajianId = buildActiveFlyerMapForDay(
                        day,
                        items,
                        flyers,
                        batalIds,
                        todayStr
                      );

                      return items.map((kajian, idx) => {
                      const isLast = idx === items.length - 1;
                      const isBatal = batalIds.has(kajian.id);

                      const activeFlyer = activeFlyerByKajianId[kajian.id];

                      const isHighlighted = !!activeFlyer;
                      const activeFlyerDate = activeFlyer?.tanggal_berlaku?.slice(0, 10);
                      const flyerTag = activeFlyer
                        ? activeFlyerDate === todayStr
                          ? "✦ Hari Ini"
                          : activeFlyerDate === tomorrowStr
                          ? "✦ Besok"
                          : "✦ Info Flyer"
                        : null;

                      const itemInner = (
                        <>
                          {isHighlighted && (
                            <View style={[styles.stabiloLeftBar, { backgroundColor: colors.gold }]} />
                          )}
                          <View style={styles.bentoItemTop}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                              <View
                                style={[
                                  styles.bentoTimeChip,
                                  {
                                    backgroundColor: isHighlighted
                                      ? colors.isDark
                                        ? "rgba(217,180,67,0.22)"
                                        : "rgba(201,162,39,0.2)"
                                      : colors.highlight,
                                  },
                                ]}
                              >
                                <Feather
                                  name="clock"
                                  size={10}
                                  color={isHighlighted ? (colors.isDark ? "#F5E6A3" : "#6B4E00") : colors.accentText}
                                />
                                <Text
                                  style={[
                                    styles.bentoTime,
                                    { color: isHighlighted ? (colors.isDark ? "#F5E6A3" : "#6B4E00") : colors.accentText },
                                  ]}
                                >
                                  {kajian.waktu.includes("konfirmasi") ? "Confirm" : kajian.waktu.split("-")[0].trim()}
                                </Text>
                              </View>
                              {flyerTag && (
                                <View
                                  style={[
                                    styles.soonBadge,
                                    {
                                      backgroundColor: colors.isDark
                                        ? "rgba(232,199,102,0.22)"
                                        : "rgba(201,162,39,0.18)",
                                      borderWidth: 1,
                                      borderColor: "rgba(201,162,39,0.55)",
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.soonBadgeText,
                                      { color: colors.isDark ? "#F5E6A3" : "#7A5900" },
                                    ]}
                                  >
                                    {flyerTag}
                                  </Text>
                                </View>
                              )}
                            </View>
                            {(() => {
                              const pMatch = kajian.hari.match(/pekan(?:\s*ke[- ]*)?\s*([\d]+(?:\s*(?:&|,|dan|-)\s*\d+)*)/i);
                              if (pMatch) {
                                return (
                                  <View style={[styles.bentoPekanBadge, { backgroundColor: colors.goldLight }]}>
                                    <Text style={[styles.bentoPekanText, { color: colors.goldForeground }]}>
                                      Pekan {pMatch[1].trim()}
                                    </Text>
                                  </View>
                                );
                              }
                              return null;
                            })()}
                          </View>
                          <Text
                            style={[
                              styles.bentoTitle,
                              {
                                color: isBatal ? colors.mutedForeground : colors.foreground,
                                fontFamily: isHighlighted ? "Inter_700Bold" : "Inter_500Medium",
                                textDecorationLine: isBatal ? "line-through" : "none",
                              },
                            ]}
                            numberOfLines={2}
                          >
                            {kajian.judul}
                          </Text>
                          <Text style={[styles.bentoLoc, { color: isBatal ? colors.destructive : colors.mutedForeground }]} numberOfLines={1}>
                            {isBatal ? (
                              <><Feather name="alert-circle" size={10} /> Dibatalkan</>
                            ) : (
                              <><Feather name="map-pin" size={10} /> {kajian.lokasi}</>
                            )}
                          </Text>
                        </>
                      );

                      return (
                        <Pressable
                          key={kajian.id}
                          onPress={() => {
                            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            router.push(`/kajian/${kajian.id}`);
                          }}
                          style={({ pressed }) => [
                            {
                              borderBottomWidth: isLast ? 0 : 1,
                              borderBottomColor: colors.border,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                        >
                          {isHighlighted ? (
                            <LinearGradient
                              colors={
                                colors.isDark
                                  ? ["rgba(217,180,67,0.18)", "rgba(217,180,67,0.03)"]
                                  : ["rgba(245,230,163,0.58)", "rgba(255,251,235,0.18)"]
                              }
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={[styles.bentoItem, { position: "relative", paddingLeft: 20 }]}
                            >
                              {itemInner}
                            </LinearGradient>
                          ) : (
                            <View style={styles.bentoItem}>{itemInner}</View>
                          )}
                        </Pressable>
                      );
                    });
                    })()}
                  </View>
                </View>
              );
            })}
          </View>

          <View style={{ height: 20 }} />
        </View>

        <Modal visible={!!selectedFlyer} transparent={true} animationType="fade" onRequestClose={() => setSelectedFlyer(null)}>
          <View style={styles.modalContainer}>
            <Pressable style={styles.modalCloseBtn} onPress={() => setSelectedFlyer(null)}>
              <Feather name="x" size={24} color="#FFF" />
            </Pressable>

            <View style={[styles.modalScrollContent, { width: "100%", flex: 1 }]}>
              {selectedFlyer && (
                <>
                  <Image
                    source={{ uri: selectedFlyer.image_url }}
                    style={{ width: "100%", height: "55%", borderRadius: 12, backgroundColor: "#000", marginBottom: 16 }}
                    contentFit="contain"
                  />
                  {selectedFlyer.keterangan ? (
                    <View style={[styles.modalTextContainer, { flex: 1, padding: 0, overflow: 'hidden' }]}>
                      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
                        <Text
                          selectable={true}
                          selectionColor={colors.primary}
                          style={[styles.modalText, { margin: 0 }, Platform.OS === "web" && { userSelect: "text" as any }]}
                        >
                          {selectedFlyer.keterangan}
                        </Text>
                      </ScrollView>
                    </View>
                  ) : null}
                </>
              )}
            </View>
          </View>
        </Modal>

        {/* ── Modal Arsip Flyer ────────────────────────── */}
        <Modal visible={showArsipModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowArsipModal(false)}>
          <View style={[{ flex: 1, backgroundColor: colors.background }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Pressable onPress={() => setShowArsipModal(false)} hitSlop={8}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
              <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: colors.foreground }}>Arsip Flyer</Text>
              <View style={{ width: 22 }} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, width: "100%", maxWidth: 560, alignSelf: "center" }}>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 16 }}>
                Poster kajian yang lebih lama dari 10 terbaru.
              </Text>
              {(() => {
                // Tampilkan sesuai urutan upload asli
                const archivedFlyers = sortedFlyers.slice(10);

                if (archivedFlyers.length === 0) {
                  return (
                    <View style={{ alignItems: "center", paddingVertical: 40 }}>
                      <Feather name="archive" size={40} color={colors.mutedForeground} style={{ opacity: 0.4, marginBottom: 12 }} />
                      <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: "Inter_500Medium" }}>Belum ada flyer di arsip.</Text>
                    </View>
                  );
                }

                return archivedFlyers.map((f) => {
                  const ratio = imageAspectRatios[f.id] || 16 / 9;
                  const getKajianTitle = (id: string) => {
                    const k = allKajianList.find((x) => x.id === id);
                    return k ? k.judul : id;
                  };
                  const formatDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => {
                        setShowArsipModal(false);
                        setTimeout(() => setSelectedFlyer(f), 300);
                      }}
                      style={({ pressed }) => [{
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: pressed ? colors.highlight : colors.card,
                        overflow: "hidden",
                        marginBottom: 14,
                      }]}
                    >
                      <Image
                        source={{ uri: f.image_url }}
                        style={{ width: "100%", aspectRatio: ratio, maxHeight: 420, backgroundColor: "rgba(0,0,0,0.03)" }}
                        contentFit="contain"
                        onLoad={(e) => {
                          if (e.source.width && e.source.height) {
                            setImageAspectRatios(prev => ({ ...prev, [f.id]: e.source.width / e.source.height }));
                          }
                        }}
                      />
                      <View style={{ padding: 12 }}>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 2 }}>
                          {getKajianTitle(f.kajian_id)}
                        </Text>
                        {f.keterangan ? (
                          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 4 }} numberOfLines={2}>
                            {f.keterangan}
                          </Text>
                        ) : null}
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Feather name="user" size={10} color={colors.mutedForeground} />
                          <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                            {f.dibuat_oleh} · {formatDate(f.created_at)}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </Modal>
      </WebPullToRefresh>

      {/* Gulungan kertas mengambang berisi materi kajian terdekat (sinkron dengan progress materi) */}
      <FloatingScrollParchment kajian={highlight} bottomOffset={insets.bottom + 70} />

      {/* Modal Kalender Asli per Bulan (sinkron Masehi & Hijriah) */}
      <FullCalendarModal
        visible={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        kajianData={calendarKajianData}
        onSyncNotif={handleSyncNotif}
      />

      {/* Chatbot Asisten Admin Kajian Otomatis */}
      <MulazamahChatbotModal
        visible={showChatbotModal}
        onClose={() => setShowChatbotModal(false)}
        allKajianList={allKajianList}
        flyers={flyers}
        batalList={batalList}
        highlight={highlight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stickyDateWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 60,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(201,162,39,0.45)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
  },
  stickyDateInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stickyCalendarIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  stickyDateMasehi: {
    fontSize: 12.5,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  stickyDateHijri: {
    fontSize: 10.5,
    fontFamily: "Inter_500Medium",
    color: "#F5E6A3",
  },
  stickyRightPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  stickyRightSep: {
    width: 1,
    height: 12,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  stabiloLeftBar: {
    position: "absolute",
    left: 6,
    top: 10,
    bottom: 10,
    width: 3.5,
    borderRadius: 4,
  },
  soonBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  soonBadgeText: {
    fontSize: 9.5,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.25,
  },

  // Header
  headerSection: {
    paddingHorizontal: 20,
    paddingBottom: 0,
    overflow: "hidden",
  },
  goldTopBar: {
    height: 3,
    marginHorizontal: -20,
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  calendarLaunchCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderColor: "rgba(201,162,39,0.4)",
    marginBottom: 12,
  },
  calendarLaunchLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  calendarLaunchIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarLaunchMasehi: {
    fontSize: 13.5,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  calendarCombinedRight: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 3,
  },
  calendarRightDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  pekanText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: "#F5E6A3",
    letterSpacing: 0.3,
  },
  calendarLaunchHijri: {
    fontSize: 11.5,
    fontFamily: "Inter_500Medium",
    color: "#F5E6A3",
    marginTop: 2,
  },
  calendarLaunchRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  calendarLaunchAction: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
  },
  greetingArabic: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#E8C766",
    letterSpacing: 0.4,
    marginBottom: 1,
    textAlign: "left",
  },
  greetingText: {
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.75)",
  },
  addScheduleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addScheduleBtnText: {
    color: "#FFF",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  nameText: {
    fontSize: 21,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginTop: 1,
    letterSpacing: 0.2,
  },
  avatarBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1.5,
    marginBottom: 5,
  },
  avatarLetter: {
    fontSize: 19,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  roleChip: {
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleChipText: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
    textTransform: "capitalize",
  },
  roleChipDev: {
    backgroundColor: "rgba(201,162,39,0.28)",
    borderWidth: 1,
  },
  roleChipDevText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#F5E6A3",
    textTransform: "capitalize",
  },
  headerRightBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
  },
  headerRightBtnText: {
    color: "#FFF",
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    marginTop: 3,
  },
  themeToggleBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(201,162,39,0.35)",
  },

  // Total Kajian (compact pill)
  totalKajianWrap: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  totalKajianPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(201,162,39,0.38)",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  totalKajianLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.85)",
  },
  totalKajianDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "rgba(245,230,163,0.6)",
  },
  totalKajianNum: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  mosqueWrapper: {
    marginHorizontal: -20,
  },

  // Content
  content: { paddingHorizontal: 20, paddingTop: 20 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionAccent: {
    width: 4,
    height: 18,
    borderRadius: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    flex: 1,
  },
  testBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  testBtnText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  // Highlight card
  highlightCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 30,
    overflow: "hidden",
  },
  highlightTopBar: {
    height: 3,
  },
  highlightInner: {
    padding: 16,
  },
  highlightTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  highlightBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  highlightBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  highlightTime: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  highlightJudul: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
    lineHeight: 24,
    textAlign: "left",
  },
  highlightUstadz: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 10,
    textAlign: "left",
  },
  highlightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  highlightLoc: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  bentoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  bentoCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 4,
  },
  bentoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bentoDayAccent: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  bentoDayText: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  bentoContent: {
    paddingBottom: 4,
  },
  bentoItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bentoItemTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  bentoTimeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bentoTime: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  bentoPekanBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bentoPekanText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  bentoTitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
    lineHeight: 19,
    textAlign: "left",
  },
  bentoLoc: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textAlign: "left",
  },

  // Flyers
  flyerCard: {
    width: 280,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.02)",
  },
  flyerImage: {
    width: "100%",
    height: "100%",
  },

  // Pengajar Card
  pengajarCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    gap: 14,
  },
  pengajarAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pengajarAvatarText: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  pengajarNama: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    marginBottom: 1,
  },
  pengajarSub: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 2,
  },
  pengajarRole: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
  },
  modalCloseBtn: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 20,
  },
  modalScrollContent: {
    paddingTop: 100,
    paddingBottom: 40,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  modalTextContainer: {
    marginTop: 20,
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.1)",
    padding: 16,
    borderRadius: 12,
  },
  modalText: {
    color: "#FFF",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  }
});
