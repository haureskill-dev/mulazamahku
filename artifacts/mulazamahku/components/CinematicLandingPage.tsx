import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { setThemeMode } from "@/services/themeStore";

interface MotionItem {
  arabic?: string;
  text?: string;
  source?: string;
}

interface MotionScene {
  id: string;
  tag: string;
  durationMs: number;
  headline: string;
  items: MotionItem[];
  isOpening?: boolean;
  isFinal?: boolean;
}

const SCENES: MotionScene[] = [
  {
    id: "opening",
    tag: "MUHASABAH PENUNTUT ILMU",
    durationMs: 8800,
    isOpening: true,
    headline:
      "Pernahkah merasa lelah berjalan sendiri dalam menuntut ilmu, bingung harus mulai dari mana, atau mudah terputus di tengah jalan?",
    items: [
      { arabic: "إنما العلم يأتى ولم يأتي", source: "ابن عباس رضي الله عنهما" },
      { arabic: "العلم لا يعادله شيء لمن صحت نيته", source: "الإمام أحمد رحمه الله" },
    ],
  },
  {
    id: "keteguhan",
    tag: "RAHASIA KETEGUHAN · MULAZAMAH",
    durationMs: 8800,
    headline:
      "Mengapa para ulama kokoh di atas ilmu? Karena mereka menetap lama bersama guru yang membimbing dari ilmu dasar hingga puncak.",
    items: [
      { arabic: "وصحبة أستاذ • وطول زمان\nوملازمة أستاذ • وطول زمان", source: "ديوان الشافعي" },
      { arabic: "من ثبت نبت", text: "Barang siapa yang menetap, maka dia akan tumbuh." },
      { arabic: "الذي يربي الناس بصغار العلم قبل كباره", source: "الإمام البخاري رحمه الله" },
    ],
  },
  {
    id: "tiga-jengkal",
    tag: "TIGA JENGKAL ILMU & KESABARAN",
    durationMs: 9200,
    headline:
      "Di jengkal manakah hati kita berada hari ini? Semakin dalam ilmu seorang penuntut ilmu, semakin lapang tawadhunya.",
    items: [
      {
        arabic:
          "العلم ثلاثة أشبار, من دخل في الشبر الأول تكبر, ومن دخل في الشبر الثاني تواضع, ومن دخل في شبر الثالث علم أنه ما يعلم.",
        source: "الشيخ بكر بن زيد رحمه الله",
      },
      {
        text: "Jangan tergesa-gesa dan cepat bosan, ikhlash, sabar, tempuh cara yang benar, dan istiqomah dalam menuntut ilmu.",
      },
    ],
  },
  {
    id: "adab",
    tag: "ADAB & KELAPANGAN HATI",
    durationMs: 8800,
    headline:
      "Bagaimana menjaga adab kepada sang guru, menjauhi fanatisme buta, serta tetap istiqomah meraih ilmu semampu kita?",
    items: [
      { text: "Adab seorang penuntut ilmu dalam menyikapi kesalahan sang muallim." },
      { text: "Jangan seperti orang yang fanatik (taassub) karena ini dilarang dalam agama kita." },
      { arabic: "ما لا يدرك كله لا يدرك جله" },
    ],
  },
  {
    id: "waktu",
    tag: "KEBERKAHAN WAKTU & USIA",
    durationMs: 8800,
    headline:
      "Merasa waktu selalu sempit di tengah kesibukan? Ingatlah siapa Pemilik waktu dan mohonlah keberkahan usia kepada-Nya.",
    items: [
      { arabic: "خير الناس من طال عمره وحسن عمله" },
      {
        text: "Allah Azza wa Jalla adalah pemilik waktu, Allah yang akan atur untuk kita. Mohonlah kepada Allah keberkahan waktu dan usia.",
      },
    ],
  },
  {
    id: "solusi",
    tag: "SOLUSI & SAHABAT SATU VISI",
    durationMs: 9500,
    isFinal: true,
    headline:
      "Kini Anda tidak berjalan sendirian. Mulazamahku hadir membersamai jadwal kajian, catatan materi guru, kitab rujukan, dan mudzakarah bersama sahabat satu visi.",
    items: [
      {
        arabic: "من ثبت نبت",
        text: "Tidak hanya sendiri, tetapi terarah bersama guru dan ditemani sahabat satu visi dalam perjalanan menuntut ilmu.",
      },
    ],
  },
];

/**
 * Palet Estetik & Lembut (4 Referensi Pinterest: Regal Navy, Ocean/Steel Blue,
 * Antique/Champagne Gold, & Soft Vanilla / Swan Wing)
 */
const THEMES = {
  light: {
    bg: "#FCFBF7",
    washA: "rgba(119,147,171,0.09)",
    washB: "rgba(224,197,143,0.16)",
    frameBorder: "rgba(12,41,72,0.06)",
    // Warna atribut latar sudut
    cornerPrimary: "rgba(27,54,93,0.16)",
    cornerSecondary: "rgba(119,147,171,0.22)",
    cornerGold: "rgba(201,154,71,0.26)",
    cornerFillGold: "rgba(224,197,143,0.12)",
    cornerFillBlue: "rgba(119,147,171,0.08)",
    // Warna panggung motion graphic kitab terbuka & pena menulis tinta
    bookCover: "#325675",
    bookCoverStroke: "rgba(12,41,72,0.42)",
    pageBg: "#FFFDF8",
    pageBgFlip: "#F7F2E6",
    pageBorder: "rgba(50,86,117,0.34)",
    spineColor: "#1B365D",
    inkGold: "#C99A47",
    inkNavy: "rgba(27,54,93,0.62)",
    penBody: "#1B365D",
    penAccent: "#C99A47",
    inkwellGlass: "rgba(119,147,171,0.20)",
    inkwellLiquid: "rgba(12,41,72,0.58)",
    deskLine: "rgba(50,86,117,0.16)",
    // Tipografi & kartu
    title: "#0C2948",
    ink: "#152638",
    muted: "#4A6075",
    accent: "#A87D32",
    hairline: "rgba(201,154,71,0.65)",
    card: "rgba(255,255,255,0.84)",
    cardBorder: "rgba(12,41,72,0.09)",
    chip: "rgba(247,244,236,0.92)",
    chipBorder: "rgba(12,41,72,0.11)",
    chipIcon: "#1B365D",
    primaryBg: "#0C2948",
    primaryText: "#F5F0E9",
    fill: "#0C2948",
    dotInactive: "rgba(12,41,72,0.18)",
  },
  dark: {
    bg: "#0B1623",
    washA: "rgba(60,80,125,0.14)",
    washB: "rgba(230,193,122,0.07)",
    frameBorder: "rgba(245,240,233,0.06)",
    // Warna atribut latar sudut
    cornerPrimary: "rgba(170,196,220,0.17)",
    cornerSecondary: "rgba(119,147,171,0.16)",
    cornerGold: "rgba(230,193,122,0.22)",
    cornerFillGold: "rgba(230,193,122,0.07)",
    cornerFillBlue: "rgba(60,80,125,0.13)",
    // Warna panggung motion graphic kitab terbuka & pena menulis tinta
    bookCover: "#233C5A",
    bookCoverStroke: "rgba(230,193,122,0.42)",
    pageBg: "#15283E",
    pageBgFlip: "#1B324C",
    pageBorder: "rgba(170,196,220,0.34)",
    spineColor: "#DFC082",
    inkGold: "#E6C17A",
    inkNavy: "rgba(215,227,238,0.68)",
    penBody: "#D7E3EE",
    penAccent: "#E6C17A",
    inkwellGlass: "rgba(119,147,171,0.22)",
    inkwellLiquid: "rgba(230,193,122,0.50)",
    deskLine: "rgba(170,196,220,0.15)",
    // Tipografi & kartu
    title: "#F5F0E9",
    ink: "#EDE7DC",
    muted: "#B6C6D6",
    accent: "#DFC082",
    hairline: "rgba(223,192,130,0.60)",
    card: "rgba(16,31,49,0.82)",
    cardBorder: "rgba(119,147,171,0.18)",
    chip: "rgba(17,34,54,0.86)",
    chipBorder: "rgba(119,147,171,0.22)",
    chipIcon: "#DFC082",
    primaryBg: "#DFC082",
    primaryText: "#0D1B2A",
    fill: "#DFC082",
    dotInactive: "rgba(245,240,233,0.22)",
  },
};

type Theme = typeof THEMES.light;

const USE_NATIVE = Platform.OS !== "web";

/**
 * Helper: membangun transformasi garis tinta yang tergambar dari kanan ke kiri
 * (arah menulis Arab/kitab) sepanjang `length` mulai waktu `t0` hingga `t1`
 * menggunakan murni `translateX` + `scaleX` (100% kompatibel native UI thread 60fps).
 */
function buildRtlInkTransforms(
  master: Animated.Value,
  length: number,
  t0: number,
  t1: number,
  fadeStart = 0.94
) {
  const half = length / 2;
  const scaleX = master.interpolate({
    inputRange: [0, t0, t1, 1],
    outputRange: [0.001, 0.001, 1, 1],
  });
  const translateX = master.interpolate({
    inputRange: [0, t0, t1, 1],
    outputRange: [half, half, 0, 0],
  });
  const opacity = master.interpolate({
    inputRange: [0, t0 - 0.005, t0 + 0.015, fadeStart, 0.99, 1],
    outputRange: [0, 0, 1, 1, 0, 0],
  });
  return { scaleX, translateX, opacity };
}

/* ──────────────────────────────────────────────────────────────────────────
 * BookAndInkMotionBackground — Motion graphic latar belakang estetik:
 *   1. Kitab membuka perlahan dari jilid tengah + selembar halaman membalik
 *   2. Pena kaligrafi (qalam) mencelup lembut ke botol tinta (mahbarah)
 *      dan menimbulkan riak tinta halus
 *   3. Pena bergerak ke halaman kitab lalu menulis baris demi baris dengan
 *      goresan tinta yang tergambar sinkron mengikuti ujung mata pena
 *   4. Atribut penuntut ilmu estetik (tumpukan kitab berpita & gulungan
 *      lembaran manuskrip) membingkai sudut atas secara lembut
 * ────────────────────────────────────────────────────────────────────────── */
const BookAndInkMotionBackground = memo(function BookAndInkMotionBackground({
  width,
  theme,
  topOffset,
  bottomOffset,
  sceneIndex,
}: {
  width: number;
  theme: Theme;
  topOffset: number;
  bottomOffset: number;
  sceneIndex: number;
}) {
  // Timeline utama koreografi membuka buku -> mencelup tinta -> menulis (0..1)
  const master = useRef(new Animated.Value(0)).current;
  // Gerak napas sangat halus untuk atribut sudut
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const ambientLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    ambientLoop.start();
    return () => ambientLoop.stop();
  }, []);

  // Putar koreografi membuka buku -> mencelup tinta -> menulis, dan mulai segar tiap ganti adegan
  useEffect(() => {
    master.setValue(0);
    const choreography = Animated.loop(
      Animated.sequence([
        Animated.timing(master, {
          toValue: 1,
          duration: 8600,
          easing: Easing.linear,
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(master, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    choreography.start();
    return () => choreography.stop();
  }, [sceneIndex]);

  const driftY = drift.interpolate({ inputRange: [0, 1], outputRange: [-5, 5] });
  const driftYRev = drift.interpolate({ inputRange: [0, 1], outputRange: [5, -5] });

  // ── Koordinat Panggung Kitab & Tinta (320 x 146) ──
  // Jilid tengah kitab berada di x = 136, lebar tiap halaman = 86 (kiri: 50..136, kanan: 136..222)
  const PAGE_W = 86;
  const HALF_PAGE = PAGE_W / 2;

  // Fase 1 (0.00 -> 0.14): Kitab membuka dari tengah ke kiri & kanan, lalu menutup halus di akhir siklus (0.95 -> 1.00)
  const bookOpenProgress = master.interpolate({
    inputRange: [0, 0.02, 0.14, 0.94, 0.99, 1],
    outputRange: [0.12, 0.12, 1, 1, 0.18, 0.12],
  });
  const bookFade = master.interpolate({
    inputRange: [0, 0.04, 0.12, 0.94, 0.995, 1],
    outputRange: [0.35, 0.65, 1, 1, 0.35, 0.35],
  });
  const bookLiftY = master.interpolate({
    inputRange: [0, 0.14, 0.94, 1],
    outputRange: [6, 0, 0, 6],
  });

  // Halaman kiri: tepi kanan terkunci di x = 136 (spine)
  const leftPageTranslateX = master.interpolate({
    inputRange: [0, 0.02, 0.14, 0.94, 0.99, 1],
    outputRange: [HALF_PAGE * 0.88, HALF_PAGE * 0.88, 0, 0, HALF_PAGE * 0.82, HALF_PAGE * 0.88],
  });
  // Halaman kanan: tepi kiri terkunci di x = 136 (spine)
  const rightPageTranslateX = master.interpolate({
    inputRange: [0, 0.02, 0.14, 0.94, 0.99, 1],
    outputRange: [-HALF_PAGE * 0.88, -HALF_PAGE * 0.88, 0, 0, -HALF_PAGE * 0.82, -HALF_PAGE * 0.88],
  });

  // Lembar halaman yang membalik (page turn) dari kiri ke kanan (0.09 -> 0.23)
  // Paruh 1 (0.09..0.16): lembar di sisi kiri melipat menuju jilid tengah
  const flipLeftScale = master.interpolate({
    inputRange: [0, 0.09, 0.16, 1],
    outputRange: [1, 1, 0.02, 0.02],
  });
  const flipLeftTx = master.interpolate({
    inputRange: [0, 0.09, 0.16, 1],
    outputRange: [0, 0, HALF_PAGE * 0.98, HALF_PAGE * 0.98],
  });
  const flipLeftOpacity = master.interpolate({
    inputRange: [0, 0.085, 0.095, 0.158, 0.162, 1],
    outputRange: [0, 0, 0.95, 0.95, 0, 0],
  });

  // Paruh 2 (0.16..0.23): lembar terbuka rebah ke sisi kanan
  const flipRightScale = master.interpolate({
    inputRange: [0, 0.16, 0.23, 1],
    outputRange: [0.02, 0.02, 1, 1],
  });
  const flipRightTx = master.interpolate({
    inputRange: [0, 0.16, 0.23, 1],
    outputRange: [-HALF_PAGE * 0.98, -HALF_PAGE * 0.98, 0, 0],
  });
  const flipRightOpacity = master.interpolate({
    inputRange: [0, 0.158, 0.162, 0.215, 0.24, 1],
    outputRange: [0, 0, 0.95, 0.85, 0, 0],
  });

  // Fase 2 (0.20 -> 0.28): Riak tinta di mulut botol mahbarah (x = 266, y = 79) saat pena mencelup
  const rippleScale = master.interpolate({
    inputRange: [0, 0.22, 0.31, 1],
    outputRange: [0.3, 0.35, 1.9, 1.9],
  });
  const rippleOpacity = master.interpolate({
    inputRange: [0, 0.215, 0.235, 0.31, 1],
    outputRange: [0, 0, 0.85, 0, 0],
  });

  // Fase 3 (0.31 -> 0.88): 5 Baris Tinta Tergambar Mengikuti Ujung Pena (Kanan -> Kiri)
  // Halaman Kanan (x: 150..206)
  const line1 = buildRtlInkTransforms(master, 56, 0.32, 0.42); // y = 63
  const line2 = buildRtlInkTransforms(master, 56, 0.44, 0.54); // y = 75
  const line3 = buildRtlInkTransforms(master, 42, 0.56, 0.64); // y = 87 (x: 164..206)
  // Halaman Kiri (x: 66..122)
  const line4 = buildRtlInkTransforms(master, 56, 0.68, 0.78); // y = 63
  const line5 = buildRtlInkTransforms(master, 44, 0.80, 0.88); // y = 75 (x: 78..122)

  // Lintasan Ujung Mata Pena (Qalam):
  // SVG pena berukuran 62x62 dengan ujung mata pena tepat di (6, 56).
  // Jadi translate(nibX - 6, nibY - 56) menempatkan ujung pena persis di titik (nibX, nibY).
  const OX = 6;
  const OY = 56;
  const penTimes = [
    0.0,   // Siap di atas botol tinta
    0.18,  // Menunggu buku selesai terbuka
    0.23,  // Mencelup ke mulut botol tinta (266, 79)
    0.27,  // Mengangkat pena dari botol tinta
    0.32,  // Tiba di awal Baris 1 halaman kanan (206, 63)
    0.37,  // Tengah Baris 1
    0.42,  // Akhir Baris 1 (150, 63)
    0.44,  // Pindah ke awal Baris 2 (206, 75)
    0.49,  // Tengah Baris 2
    0.54,  // Akhir Baris 2 (150, 75)
    0.56,  // Pindah ke awal Baris 3 (206, 87)
    0.60,  // Tengah Baris 3
    0.64,  // Akhir Baris 3 (164, 87)
    0.68,  // Melintas ke awal Baris 4 halaman kiri (122, 63)
    0.73,  // Tengah Baris 4
    0.78,  // Akhir Baris 4 (66, 63)
    0.80,  // Pindah ke awal Baris 5 (122, 75)
    0.84,  // Tengah Baris 5
    0.88,  // Akhir Baris 5 (78, 75)
    0.94,  // Kembali tenang ke atas botol tinta
    1.0,
  ];

  const penTranslateX = master.interpolate({
    inputRange: penTimes,
    outputRange: [
      272 - OX,
      270 - OX,
      266 - OX,
      264 - OX,
      206 - OX,
      178 - OX,
      150 - OX,
      206 - OX,
      178 - OX,
      150 - OX,
      206 - OX,
      185 - OX,
      164 - OX,
      122 - OX,
      94 - OX,
      66 - OX,
      122 - OX,
      100 - OX,
      78 - OX,
      272 - OX,
      272 - OX,
    ],
  });

  const penTranslateY = master.interpolate({
    inputRange: penTimes,
    outputRange: [
      56 - OY,
      58 - OY,
      79 - OY,  // masuk ke mulut botol tinta
      54 - OY,  // angkat dari botol
      63 - OY,
      61.5 - OY, // ayunan halus tangan menulis
      63 - OY,
      75 - OY,
      73.5 - OY,
      75 - OY,
      87 - OY,
      85.5 - OY,
      87 - OY,
      63 - OY,
      61.5 - OY,
      63 - OY,
      75 - OY,
      73.5 - OY,
      75 - OY,
      56 - OY,
      56 - OY,
    ],
  });

  const penRotate = master.interpolate({
    inputRange: penTimes,
    outputRange: [
      "4deg",
      "2deg",
      "-8deg",  // menukik lembut saat mencelup tinta
      "6deg",
      "0deg",
      "-3deg",
      "1deg",
      "0deg",
      "-3deg",
      "1deg",
      "0deg",
      "-3deg",
      "1deg",
      "0deg",
      "-3deg",
      "1deg",
      "0deg",
      "-3deg",
      "1deg",
      "4deg",
      "4deg",
    ],
  });

  const penOpacity = master.interpolate({
    inputRange: [0, 0.12, 0.19, 0.93, 0.98, 1],
    outputRange: [0.35, 0.55, 1, 1, 0.35, 0.35],
  });

  const isWide = width >= 640;
  const stageScale = isWide ? 1.16 : width < 360 ? 0.9 : 1;

  const cp = theme.cornerPrimary;
  const cs = theme.cornerSecondary;
  const cg = theme.cornerGold;
  const cfg = theme.cornerFillGold;
  const cfb = theme.cornerFillBlue;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Sapuan cat air (watercolor wash) lembut */}
      <Animated.View
        style={{
          position: "absolute",
          width: width * 0.85,
          height: width * 0.85,
          borderRadius: width * 0.43,
          top: -width * 0.32,
          right: -width * 0.24,
          backgroundColor: theme.washB,
          transform: [{ translateY: driftY }],
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          width: width * 0.8,
          height: width * 0.8,
          borderRadius: width * 0.4,
          bottom: -width * 0.28,
          left: -width * 0.25,
          backgroundColor: theme.washA,
          transform: [{ translateY: driftYRev }],
        }}
      />

      {/* Bingkai garis tipis halaman kitab klasik */}
      <View
        style={[
          styles.manuscriptFrame,
          {
            top: 12,
            bottom: 12,
            left: 12,
            right: 12,
            borderColor: theme.frameBorder,
          },
        ]}
      />

      {/* ── Atribut Sudut Kiri Atas: Tumpukan Kitab Estetik & Pita ────── */}
      <Animated.View
        style={{
          position: "absolute",
          top: topOffset + 32,
          left: isWide ? 28 : -12,
          transform: [{ translateY: driftY }],
        }}
      >
        <Svg width={136} height={92} viewBox="0 0 136 92">
          <Rect x="14" y="56" width="98" height="16" rx="3.5" fill={cfb} stroke={cp} strokeWidth="1.4" />
          <Line x1="23" y1="56" x2="23" y2="72" stroke={cg} strokeWidth="1.4" />
          <Line x1="30" y1="64" x2="104" y2="64" stroke={cs} strokeWidth="1" />

          <Rect x="22" y="39" width="84" height="15" rx="3.5" fill={cfg} stroke={cp} strokeWidth="1.4" />
          <Line x1="97" y1="39" x2="97" y2="54" stroke={cg} strokeWidth="1.4" />
          <Line x1="29" y1="46.5" x2="90" y2="46.5" stroke={cs} strokeWidth="1" />

          <Rect x="28" y="23" width="72" height="14" rx="3.5" fill={cfb} stroke={cp} strokeWidth="1.4" />
          <Path d="M 82 37 L 82 47 L 85.5 44.5 L 89 47 L 89 37" fill={cfg} stroke={cg} strokeWidth="1.2" />
        </Svg>
      </Animated.View>

      {/* ── Atribut Sudut Kanan Atas: Lembaran Catatan & Gulungan Ilmu ── */}
      <Animated.View
        style={{
          position: "absolute",
          top: topOffset + 34,
          right: isWide ? 28 : -12,
          transform: [{ translateY: driftYRev }],
        }}
      >
        <Svg width={132} height={96} viewBox="0 0 132 96">
          {/* Lembaran buku catatan */}
          <Rect x="34" y="18" width="62" height="66" rx="5" fill={cfb} stroke={cp} strokeWidth="1.4" />
          <Line x1="45" y1="18" x2="45" y2="84" stroke={cg} strokeWidth="1.1" />
          <Line x1="52" y1="31" x2="86" y2="31" stroke={cg} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="52" y1="41" x2="86" y2="41" stroke={cs} strokeWidth="1.1" strokeLinecap="round" />
          <Line x1="52" y1="51" x2="82" y2="51" stroke={cs} strokeWidth="1.1" strokeLinecap="round" />
          <Line x1="52" y1="61" x2="74" y2="61" stroke={cs} strokeWidth="1.1" strokeLinecap="round" />
          {/* Gulungan makhthuthah kecil di sampingnya */}
          <Rect x="16" y="42" width="12" height="40" rx="6" fill={cfg} stroke={cp} strokeWidth="1.3" />
          <Line x1="16" y1="60" x2="28" y2="60" stroke={cg} strokeWidth="1.3" />
        </Svg>
      </Animated.View>

      {/* ══════════════════════════════════════════════════════════════════
          PANGGUNG UTAMA MOTION GRAPHIC LATAR:
          MEMBUKA KITAB, MEMBALIK HALAMAN, MENCELUP TINTA, & MENULIS
          ══════════════════════════════════════════════════════════════════ */}
      <View
        style={{
          position: "absolute",
          bottom: bottomOffset,
          left: 0,
          right: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 320,
            height: 146,
            transform: [{ scale: stageScale }],
          }}
        >
          {/* 1. Garis Meja Belajar, Penyangga Rihal Halus, & Botol Tinta (Mahbarah) */}
          <Svg width={320} height={146} viewBox="0 0 320 146" style={StyleSheet.absoluteFill}>
            {/* Garis meja belajar estetik */}
            <Line x1="18" y1="124" x2="302" y2="124" stroke={theme.deskLine} strokeWidth="1.3" strokeLinecap="round" />

            {/* Kaki silang rihal kayu tipis di bawah kitab */}
            <Path
              d="M 96 124 L 166 108 M 176 124 L 106 108"
              stroke={theme.pageBorder}
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Botol Tinta Klasik (Mahbarah) di sisi kanan kitab (mulut botol di x=266, y=79) */}
            <G>
              {/* Leher & bibir botol tinta */}
              <Rect
                x="257"
                y="75"
                width="18"
                height="5.5"
                rx="2"
                fill={theme.cornerFillGold}
                stroke={theme.penAccent}
                strokeWidth="1.4"
              />
              {/* Badan botol tinta kaca bersegi */}
              <Path
                d="M 259 80.5 L 273 80.5 L 276 88 L 283 100 C 285 105, 283 117, 277 120 L 255 120 C 249 117, 247 105, 249 100 L 256 88 Z"
                fill={theme.inkwellGlass}
                stroke={theme.pageBorder}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Isi cairan tinta di dalam botol */}
              <Path
                d="M 251 103 Q 266 100, 281 103 L 278 117 L 254 117 Z"
                fill={theme.inkwellLiquid}
              />
              {/* Kilau kaca halus */}
              <Path
                d="M 255 91 L 252 101"
                stroke={theme.penAccent}
                strokeOpacity="0.55"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </G>
          </Svg>

          {/* Riak lingkaran tinta emas saat ujung pena mencelup mulut botol (266, 78) */}
          <Animated.View
            style={{
              position: "absolute",
              left: 266 - 9,
              top: 78 - 4,
              width: 18,
              height: 8,
              borderRadius: 9,
              borderWidth: 1.3,
              borderColor: theme.inkGold,
              opacity: rippleOpacity,
              transform: [{ scale: rippleScale }],
            }}
          />

          {/* 2. Kitab yang Membuka dari Jilid Tengah (x = 136, y = 44..112) */}
          <Animated.View
            style={{
              ...StyleSheet.absoluteFillObject,
              opacity: bookFade,
              transform: [{ translateY: bookLiftY }],
            }}
          >
            {/* Halaman Kiri Kitab (x: 50..136, tepi kanan terkunci di jilid x=136) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 50,
                top: 44,
                width: PAGE_W,
                height: 68,
                transform: [{ translateX: leftPageTranslateX }, { scaleX: bookOpenProgress }],
              }}
            >
              {/* Sampul belakang kiri */}
              <View
                style={{
                  position: "absolute",
                  left: -4,
                  top: 3,
                  right: 0,
                  bottom: -4,
                  backgroundColor: theme.bookCover,
                  borderTopLeftRadius: 6,
                  borderBottomLeftRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.bookCoverStroke,
                }}
              />
              {/* Tumpukan ketebalan kertas kiri */}
              <View
                style={{
                  position: "absolute",
                  left: -2,
                  top: 1.5,
                  right: 0,
                  bottom: -2,
                  backgroundColor: theme.pageBgFlip,
                  borderTopLeftRadius: 5,
                  borderBottomLeftRadius: 5,
                  borderWidth: 1,
                  borderColor: theme.pageBorder,
                }}
              />
              {/* Lembar halaman kiri utama */}
              <View
                style={{
                  flex: 1,
                  backgroundColor: theme.pageBg,
                  borderTopLeftRadius: 5,
                  borderBottomLeftRadius: 5,
                  borderWidth: 1,
                  borderColor: theme.pageBorder,
                }}
              />
            </Animated.View>

            {/* Halaman Kanan Kitab (x: 136..222, tepi kiri terkunci di jilid x=136) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 136,
                top: 44,
                width: PAGE_W,
                height: 68,
                transform: [{ translateX: rightPageTranslateX }, { scaleX: bookOpenProgress }],
              }}
            >
              {/* Sampul belakang kanan */}
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 3,
                  right: -4,
                  bottom: -4,
                  backgroundColor: theme.bookCover,
                  borderTopRightRadius: 6,
                  borderBottomRightRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.bookCoverStroke,
                }}
              />
              {/* Tumpukan ketebalan kertas kanan */}
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 1.5,
                  right: -2,
                  bottom: -2,
                  backgroundColor: theme.pageBgFlip,
                  borderTopRightRadius: 5,
                  borderBottomRightRadius: 5,
                  borderWidth: 1,
                  borderColor: theme.pageBorder,
                }}
              />
              {/* Lembar halaman kanan utama */}
              <View
                style={{
                  flex: 1,
                  backgroundColor: theme.pageBg,
                  borderTopRightRadius: 5,
                  borderBottomRightRadius: 5,
                  borderWidth: 1,
                  borderColor: theme.pageBorder,
                }}
              />
            </Animated.View>

            {/* Animasi Membalik Lembar Halaman (Page Turn Kiri -> Kanan melewati Jilid) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 50,
                top: 43,
                width: PAGE_W,
                height: 68,
                backgroundColor: theme.pageBgFlip,
                borderTopLeftRadius: 5,
                borderBottomLeftRadius: 5,
                borderWidth: 1,
                borderColor: theme.inkGold,
                opacity: flipLeftOpacity,
                transform: [{ translateX: flipLeftTx }, { scaleX: flipLeftScale }],
              }}
            />
            <Animated.View
              style={{
                position: "absolute",
                left: 136,
                top: 43,
                width: PAGE_W,
                height: 68,
                backgroundColor: theme.pageBgFlip,
                borderTopRightRadius: 5,
                borderBottomRightRadius: 5,
                borderWidth: 1,
                borderColor: theme.inkGold,
                opacity: flipRightOpacity,
                transform: [{ translateX: flipRightTx }, { scaleX: flipRightScale }],
              }}
            />

            {/* Tulang Jilid Tengah Kitab (Spine) & Pita Pembatas Emas */}
            <View
              style={{
                position: "absolute",
                left: 134.5,
                top: 44,
                width: 3,
                height: 71,
                borderRadius: 1.5,
                backgroundColor: theme.spineColor,
              }}
            />
            <Svg
              width={20}
              height={26}
              viewBox="0 0 20 26"
              style={{ position: "absolute", left: 126, top: 111 }}
            >
              <Path
                d="M 10 0 C 10 8, 7 14, 6 22 L 10 19 L 14 23 C 13 15, 11 8, 10 0 Z"
                fill={theme.inkGold}
              />
            </Svg>

            {/* 3. Baris-Baris Tinta yang Ditulis Secara Langsung (Kanan ke Kiri) */}
            {/* Baris 1 — Judul bab tinta emas di halaman kanan (x: 150..206, y: 62) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 150,
                top: 62,
                width: 56,
                height: 2.4,
                borderRadius: 1.2,
                backgroundColor: theme.inkGold,
                opacity: line1.opacity,
                transform: [{ translateX: line1.translateX }, { scaleX: line1.scaleX }],
              }}
            />
            {/* Baris 2 — Matan tinta di halaman kanan (x: 150..206, y: 74) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 150,
                top: 74,
                width: 56,
                height: 2,
                borderRadius: 1,
                backgroundColor: theme.inkNavy,
                opacity: line2.opacity,
                transform: [{ translateX: line2.translateX }, { scaleX: line2.scaleX }],
              }}
            />
            {/* Baris 3 — Matan tinta di halaman kanan (x: 164..206, y: 86) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 164,
                top: 86,
                width: 42,
                height: 2,
                borderRadius: 1,
                backgroundColor: theme.inkNavy,
                opacity: line3.opacity,
                transform: [{ translateX: line3.translateX }, { scaleX: line3.scaleX }],
              }}
            />

            {/* Baris 4 — Syarah/faidah di halaman kiri (x: 66..122, y: 62) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 66,
                top: 62,
                width: 56,
                height: 2,
                borderRadius: 1,
                backgroundColor: theme.inkNavy,
                opacity: line4.opacity,
                transform: [{ translateX: line4.translateX }, { scaleX: line4.scaleX }],
              }}
            />
            {/* Baris 5 — Catatan emas di halaman kiri (x: 78..122, y: 74) */}
            <Animated.View
              style={{
                position: "absolute",
                left: 78,
                top: 74,
                width: 44,
                height: 2.2,
                borderRadius: 1.1,
                backgroundColor: theme.inkGold,
                opacity: line5.opacity,
                transform: [{ translateX: line5.translateX }, { scaleX: line5.scaleX }],
              }}
            />
          </Animated.View>

          {/* 4. Pena Kaligrafi / Qalam Vektor yang Mencelup Tinta & Menulis */}
          <Animated.View
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 62,
              height: 62,
              opacity: penOpacity,
              transform: [
                { translateX: penTranslateX },
                { translateY: penTranslateY },
                { rotate: penRotate },
              ],
            }}
          >
            <Svg width={62} height={62} viewBox="0 0 62 62">
              {/* Bayangan lembut di bawah mata pena */}
              <Ellipse cx="8" cy="57" rx="3.5" ry="1.3" fill={theme.inkGold} opacity="0.28" />
              {/* Batang pena kaligrafi klasik (qalam) meruncing elegan */}
              <Path
                d="M 50 7 C 53 6, 56 9, 55 12 L 22 47 L 15 40 Z"
                fill={theme.penBody}
                stroke={theme.penAccent}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              {/* Cincin emas pengikat leher pena */}
              <Path
                d="M 14.5 40.5 L 21.5 47.5 L 19 50 L 12 43 Z"
                fill={theme.penAccent}
              />
              {/* Mata pena kaligrafi (nib) menuju titik (6, 56) */}
              <Path
                d="M 12.5 43.5 L 18.5 49.5 L 6 56 Z"
                fill={theme.pageBgFlip}
                stroke={theme.penAccent}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Belahan celah tinta pada nib & tetes tinta emas di ujung (6, 56) */}
              <Line x1="6" y1="56" x2="13.5" y2="48.5" stroke={theme.penBody} strokeWidth="1" />
              <Circle cx="6" cy="56" r="1.5" fill={theme.inkGold} />
            </Svg>
          </Animated.View>
        </View>
      </View>
    </View>
  );
});

interface Props {
  onEnter: () => void;
}

export function CinematicLandingPage({ onEnter }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { isDark } = useColors();
  const t: Theme = isDark ? THEMES.dark : THEMES.light;
  const isCompact = screenW < 420;

  const [sceneIndex, setSceneIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const scene = SCENES[sceneIndex];

  const headerFade = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(12)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const headlineFade = useRef(new Animated.Value(0)).current;
  const headlineY = useRef(new Animated.Value(14)).current;
  const itemFades = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const itemYs = useRef([0, 1, 2].map(() => new Animated.Value(16))).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    headerFade.setValue(0);
    headerY.setValue(12);
    lineScale.setValue(0);
    headlineFade.setValue(0);
    headlineY.setValue(14);
    ctaFade.setValue(0);
    ctaY.setValue(12);
    itemFades.forEach((a) => a.setValue(0));
    itemYs.forEach((a) => a.setValue(16));

    const ease = Easing.out(Easing.cubic);
    const anims: Animated.CompositeAnimation[] = [
      Animated.parallel([
        Animated.timing(headerFade, { toValue: 1, duration: 750, easing: ease, useNativeDriver: USE_NATIVE }),
        Animated.timing(headerY, { toValue: 0, duration: 750, easing: ease, useNativeDriver: USE_NATIVE }),
      ]),
      Animated.timing(lineScale, {
        toValue: 1,
        duration: 700,
        delay: 180,
        easing: ease,
        useNativeDriver: USE_NATIVE,
      }),
      Animated.parallel([
        Animated.timing(headlineFade, { toValue: 1, duration: 820, delay: 260, easing: ease, useNativeDriver: USE_NATIVE }),
        Animated.timing(headlineY, { toValue: 0, duration: 820, delay: 260, easing: ease, useNativeDriver: USE_NATIVE }),
      ]),
    ];

    scene.items.forEach((_, i) => {
      const delay = 520 + i * 280;
      anims.push(
        Animated.parallel([
          Animated.timing(itemFades[i], { toValue: 1, duration: 780, delay, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(itemYs[i], { toValue: 0, duration: 780, delay, easing: ease, useNativeDriver: USE_NATIVE }),
        ])
      );
    });

    if (scene.isFinal) {
      anims.push(
        Animated.parallel([
          Animated.timing(ctaFade, { toValue: 1, duration: 800, delay: 820, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(ctaY, { toValue: 0, duration: 800, delay: 820, easing: ease, useNativeDriver: USE_NATIVE }),
        ])
      );
    }

    const combo = Animated.parallel(anims);
    combo.start();
    return () => combo.stop();
  }, [sceneIndex]);

  useEffect(() => {
    if (!autoPlay || scene.isFinal) return;
    const id = setTimeout(() => {
      setSceneIndex((prev) => (prev < SCENES.length - 1 ? prev + 1 : prev));
    }, scene.durationMs);
    return () => clearTimeout(id);
  }, [sceneIndex, autoPlay, scene.durationMs, scene.isFinal]);

  const goNext = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex < SCENES.length - 1) setSceneIndex(sceneIndex + 1);
  }, [sceneIndex]);

  const goPrev = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex > 0) setSceneIndex(sceneIndex - 1);
  }, [sceneIndex]);

  const handleEnter = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onEnter();
  };

  const handleReplay = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setSceneIndex(0);
    setAutoPlay(true);
  };

  const toggleTheme = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setThemeMode(isDark ? "light" : "dark");
  };

  const bottomNavReserve = Math.max(insets.bottom, 14) + 52;

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* ── Motion Graphic Latar: Membuka Kitab & Menulis dengan Tinta ── */}
      <BookAndInkMotionBackground
        width={screenW}
        theme={t}
        topOffset={insets.top + 12}
        bottomOffset={bottomNavReserve}
        sceneIndex={sceneIndex}
      />

      {/* ── Top Bar Bersih (Tanpa Bar Waktu Berjalan) ───────────────── */}
      <View style={[styles.topChrome, { paddingTop: insets.top + (Platform.OS === "web" ? 16 : 12) }]}>
        <View style={styles.topActionRow}>
          <View style={[styles.topBrandPill, { backgroundColor: t.chip, borderColor: t.chipBorder }]}>
            <Text style={[styles.topBrandText, { color: t.title }]}>MULAZAMAHKU</Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={toggleTheme}
              accessibilityLabel={isDark ? "Ganti ke mode terang vanilla" : "Ganti ke mode gelap"}
              style={({ pressed }) => [
                styles.iconPill,
                { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Feather name={isDark ? "sun" : "moon"} size={13} color={t.chipIcon} />
            </Pressable>
            <Pressable
              onPress={handleEnter}
              style={({ pressed }) => [styles.enterPill, { backgroundColor: t.primaryBg, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.enterPillText, { color: t.primaryText }]}>Masuk</Text>
              <Feather name="arrow-right" size={13} color={t.primaryText} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* ── Panggung Utama Teks Mutiara Ilmu ────────────────────────── */}
      <ScrollView
        style={{ flex: 1, zIndex: 10 }}
        contentContainerStyle={[
          styles.stage,
          {
            paddingTop: insets.top + 58,
            // Menyisakan ruang lapang di bawah agar animasi membuka kitab & pena menulis tinta terlihat utuh
            paddingBottom: bottomNavReserve + 148,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stageInner}>
          {scene.isOpening ? (
            <Animated.View style={[styles.openingBrand, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>
              <View style={[styles.logoFrame, isDark && { shadowColor: "#000000", shadowOpacity: 0.35 }]}>
                <Image source={require("@/assets/images/logo.png")} style={styles.logoImg} resizeMode="contain" />
              </View>
              <Text style={[styles.openingTitle, { color: t.title }]}>Mulazamahku</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={[styles.openingSub, { color: t.accent, fontSize: isCompact ? 11.2 : 13.5 }]}
              >
                {"Bersama Ustadzah Rubeya Litiloly, S.Kom. حفظها\u00A0الله"}
              </Text>
            </Animated.View>
          ) : null}

          <Animated.View style={[styles.tagSection, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>
            <Text style={[styles.tagText, { color: t.muted }]}>{scene.tag}</Text>
            <Animated.View
              style={[styles.animatedHairline, { backgroundColor: t.hairline, transform: [{ scaleX: lineScale }] }]}
            />
          </Animated.View>

          <Animated.Text
            style={[
              styles.headline,
              {
                color: t.ink,
                fontSize: isCompact ? 16.5 : 19.5,
                lineHeight: isCompact ? 25.5 : 29.5,
                opacity: headlineFade,
                transform: [{ translateY: headlineY }],
              },
            ]}
          >
            {scene.headline}
          </Animated.Text>

          <View style={styles.itemsStack}>
            {scene.items.map((item, idx) => (
              <Animated.View
                key={`${scene.id}-${idx}`}
                style={[
                  styles.motionQuoteCard,
                  {
                    backgroundColor: t.card,
                    borderColor: t.cardBorder,
                    opacity: itemFades[idx],
                    transform: [{ translateY: itemYs[idx] }],
                  },
                ]}
              >
                {item.arabic && (
                  <Text
                    style={[
                      styles.quoteArabic,
                      { color: t.title, fontSize: isCompact ? 18 : 21.5, lineHeight: isCompact ? 31 : 37 },
                    ]}
                  >
                    {item.arabic}
                  </Text>
                )}
                {item.text && (
                  <Text
                    style={[
                      styles.quoteText,
                      { color: t.ink, fontSize: isCompact ? 13.5 : 14.8 },
                      item.arabic ? { marginTop: 7 } : null,
                    ]}
                  >
                    {item.text}
                  </Text>
                )}
                {item.source && <Text style={[styles.quoteSource, { color: t.accent }]}>— {item.source}</Text>}
              </Animated.View>
            ))}
          </View>

          {scene.isFinal && (
            <Animated.View style={[styles.finaleCtaWrap, { opacity: ctaFade, transform: [{ translateY: ctaY }] }]}>
              <Pressable
                onPress={handleEnter}
                style={({ pressed }) => [
                  styles.finalePrimaryBtn,
                  { backgroundColor: t.primaryBg, opacity: pressed ? 0.9 : 1 },
                ]}
              >
                <Text style={[styles.finalePrimaryText, { color: t.primaryText }]}>
                  Insyaallah Siap Membersamai Guru dalam Menuntut Ilmu
                </Text>
                <Feather name="arrow-right" size={18} color={t.primaryText} />
              </Pressable>
              <Pressable onPress={handleEnter} style={styles.finaleTextBtn}>
                <Text style={[styles.finaleGhostText, { color: t.title }]}>Masuk ke Aplikasi Mulazamahku</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      </ScrollView>

      {/* ── Navigasi Bawah Bersih ───────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
        <Pressable
          onPress={goPrev}
          disabled={sceneIndex === 0}
          style={({ pressed }) => [
            styles.navCircleBtn,
            { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: sceneIndex === 0 ? 0.35 : pressed ? 0.7 : 1 },
          ]}
          accessibilityLabel="Halaman sebelumnya"
        >
          <Feather name="chevron-left" size={18} color={t.chipIcon} />
        </Pressable>

        <View style={styles.dotsRow}>
          {SCENES.map((s, i) => {
            const active = i === sceneIndex;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSceneIndex(i)}
                hitSlop={8}
                style={[styles.dot, { width: active ? 22 : 6, backgroundColor: active ? t.fill : t.dotInactive }]}
              />
            );
          })}
        </View>

        <Pressable
          onPress={scene.isFinal ? handleReplay : goNext}
          style={({ pressed }) => [
            styles.navCircleBtn,
            { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: pressed ? 0.7 : 1 },
          ]}
          accessibilityLabel={scene.isFinal ? "Putar ulang" : "Halaman berikutnya"}
        >
          <Feather
            name={scene.isFinal ? "rotate-ccw" : "chevron-right"}
            size={scene.isFinal ? 15 : 18}
            color={t.chipIcon}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: "hidden" },
  manuscriptFrame: {
    position: "absolute",
    borderWidth: 1,
    borderRadius: 22,
  },
  topChrome: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20, paddingHorizontal: 18 },
  topActionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  topBrandPill: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  topBrandText: { fontSize: 10.5, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  iconPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  enterPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 13, paddingVertical: 6, borderRadius: 20 },
  enterPillText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  stage: { flexGrow: 1, paddingHorizontal: 22, justifyContent: "center", alignItems: "center" },
  stageInner: { width: "100%", maxWidth: 600, alignItems: "center" },
  openingBrand: { alignItems: "center", width: "100%", marginBottom: 14 },
  logoFrame: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    shadowColor: "#0C2948",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
    overflow: "hidden",
  },
  logoImg: { width: "100%", height: "100%" },
  openingTitle: { fontSize: 24, fontFamily: "Inter_700Bold", letterSpacing: 0.3, marginBottom: 2 },
  openingSub: { fontFamily: "Inter_500Medium", textAlign: "center", width: "100%", paddingHorizontal: 4 },
  tagSection: { alignItems: "center", marginBottom: 12 },
  tagText: { fontSize: 10.5, fontFamily: "Inter_700Bold", letterSpacing: 1.6, textAlign: "center", marginBottom: 8 },
  animatedHairline: { width: 48, height: 1.5, borderRadius: 1 },
  headline: {
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  itemsStack: { width: "100%", gap: 10 },
  motionQuoteCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  quoteArabic: { fontFamily: "Inter_600SemiBold", textAlign: "center" },
  quoteText: { fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 21.5 },
  quoteSource: { fontSize: 12, fontFamily: "Inter_500Medium", textAlign: "center", marginTop: 6 },
  finaleCtaWrap: { width: "100%", alignItems: "center", marginTop: 16, gap: 6 },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 15,
    shadowColor: "#0C2948",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 3,
  },
  finalePrimaryText: { fontSize: 13.5, fontFamily: "Inter_700Bold", textAlign: "center", flexShrink: 1 },
  finaleTextBtn: { paddingVertical: 8, paddingHorizontal: 12 },
  finaleGhostText: { fontSize: 13, fontFamily: "Inter_600SemiBold", textDecorationLine: "underline" },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dot: { height: 6, borderRadius: 3 },
});
