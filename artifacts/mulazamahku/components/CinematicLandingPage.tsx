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
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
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
    durationMs: 9000,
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
    durationMs: 9000,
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
    durationMs: 9500,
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
    durationMs: 9000,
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
    durationMs: 9000,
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
    durationMs: 9800,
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
 * Palet Lembut & Teduh (4 Referensi Pinterest: Regal Navy, Ocean/Steel Blue,
 * Antique/Champagne Gold, & Soft Vanilla / Swan Wing)
 */
const THEMES = {
  light: {
    bg: "#FCFBF7",
    washA: "rgba(119,147,171,0.08)",
    washB: "rgba(224,197,143,0.14)",
    // Ilustrasi kitab besar di latar belakang (halus & menyatu sebagai watermark hidup)
    bgArtOpacity: 0.34,
    coverFill: "rgba(50,86,117,0.16)",
    coverStroke: "rgba(12,41,72,0.38)",
    pageFill: "rgba(255,253,247,0.92)",
    pageFanFill: "rgba(245,240,230,0.85)",
    pageStroke: "rgba(50,86,117,0.34)",
    pageMargin: "rgba(201,154,71,0.28)",
    spineShadow: "rgba(12,41,72,0.10)",
    inkGold: "rgba(184,134,45,0.82)",
    inkScript: "rgba(27,54,93,0.62)",
    penShaft: "rgba(12,41,72,0.72)",
    penGold: "rgba(184,134,45,0.88)",
    inkwellFill: "rgba(119,147,171,0.18)",
    inkwellLiquid: "rgba(12,41,72,0.48)",
    // Tipografi & kartu transparan lembut agar latar kitab tetap tampak samar di belakang
    title: "#0C2948",
    ink: "#152638",
    muted: "#4A6075",
    accent: "#A87D32",
    hairline: "rgba(201,154,71,0.65)",
    card: "rgba(255,255,255,0.74)",
    cardBorder: "rgba(12,41,72,0.09)",
    chip: "rgba(247,244,236,0.90)",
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
    washB: "rgba(230,193,122,0.06)",
    // Ilustrasi kitab besar di latar belakang mode gelap
    bgArtOpacity: 0.32,
    coverFill: "rgba(35,60,90,0.45)",
    coverStroke: "rgba(230,193,122,0.38)",
    pageFill: "rgba(19,37,58,0.88)",
    pageFanFill: "rgba(25,47,73,0.82)",
    pageStroke: "rgba(170,196,220,0.34)",
    pageMargin: "rgba(230,193,122,0.26)",
    spineShadow: "rgba(0,0,0,0.26)",
    inkGold: "rgba(230,193,122,0.85)",
    inkScript: "rgba(215,227,238,0.66)",
    penShaft: "rgba(225,235,244,0.78)",
    penGold: "rgba(230,193,122,0.88)",
    inkwellFill: "rgba(119,147,171,0.20)",
    inkwellLiquid: "rgba(230,193,122,0.45)",
    // Tipografi & kartu
    title: "#F5F0E9",
    ink: "#EDE7DC",
    muted: "#B6C6D6",
    accent: "#DFC082",
    hairline: "rgba(223,192,130,0.60)",
    card: "rgba(14,28,44,0.72)",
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
const DESIGN_W = 600;
const DESIGN_H = 440;

/* ──────────────────────────────────────────────────────────────────────────
 * CalligraphicInkLine — Baris tulisan kaligrafi melengkung organik (mengikuti
 * lengkung lembaran kitab) yang terungkap mulus dari kanan ke kiri tanpa
 * distorsi/gepeng saat ujung pena melewatinya.
 * ────────────────────────────────────────────────────────────────────────── */
function CalligraphicInkLine({
  master,
  rightEdge,
  top,
  fullWidth,
  height,
  t0,
  t1,
  children,
}: {
  master: Animated.Value;
  rightEdge: number;
  top: number;
  fullWidth: number;
  height: number;
  t0: number;
  t1: number;
  children: React.ReactNode;
}) {
  const revealW = master.interpolate({
    inputRange: [0, t0, t1, 1],
    outputRange: [0, 0, fullWidth, fullWidth],
  });
  const fade = master.interpolate({
    inputRange: [0, t0 - 0.005, t0 + 0.015, 0.92, 0.985, 1],
    outputRange: [0, 0, 1, 1, 0, 0],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        right: DESIGN_W - rightEdge,
        top,
        width: revealW,
        height,
        opacity: fade,
        overflow: "hidden",
      }}
    >
      <View style={{ position: "absolute", right: 0, top: 0, width: fullWidth, height }}>
        {children}
      </View>
    </Animated.View>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * LargeOrganicBookBackground — Satu ilustrasi background besar kitab klasik
 * yang melengkung alami (gull-wing pages, lembaran kertas bertumpuk lembut,
 * pita pembatas melambai, botol tinta mahbarah bulat klasik, & pena kaligrafi
 * qalam panjang yang luwes) — TANPA gambar kecil di pojok kanan/kiri atas.
 * ────────────────────────────────────────────────────────────────────────── */
const LargeOrganicBookBackground = memo(function LargeOrganicBookBackground({
  screenW,
  screenH,
  theme,
}: {
  screenW: number;
  screenH: number;
  theme: Theme;
}) {
  // Siklus panjang 13.5 detik agar gerakan sangat tenang, mengalir, & tidak kaku
  const master = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const masterLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(master, {
          toValue: 1,
          duration: 13500,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
        Animated.timing(master, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ])
    );
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 5400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 5400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    masterLoop.start();
    breatheLoop.start();
    return () => {
      masterLoop.stop();
      breatheLoop.stop();
    };
  }, []);

  // Skala besar memenuhi latar belakang dengan proporsional di HP maupun Desktop
  const targetW = Math.min(Math.max(screenW * 1.12, 430), 760);
  const artScale = targetW / DESIGN_W;

  // Napas alami kitab (mengambang lembut & tidak kaku)
  const floatY = breathe.interpolate({ inputRange: [0, 1], outputRange: [5, -6] });
  const gentleTilt = breathe.interpolate({ inputRange: [0, 1], outputRange: ["-1.2deg", "0.8deg"] });

  // 1. Mekar membukanya kitab di awal siklus (halus, organik, tidak gepeng kaku)
  const bookOpenScaleX = master.interpolate({
    inputRange: [0, 0.05, 0.14, 0.93, 0.99, 1],
    outputRange: [0.82, 0.93, 1, 1, 0.86, 0.82],
  });
  const bookOpenScaleY = master.interpolate({
    inputRange: [0, 0.12, 0.94, 1],
    outputRange: [0.95, 1, 1, 0.95],
  });
  const bookCycleOpacity = master.interpolate({
    inputRange: [0, 0.06, 0.14, 0.92, 0.985, 1],
    outputRange: [
      theme.bgArtOpacity * 0.55,
      theme.bgArtOpacity * 0.85,
      theme.bgArtOpacity,
      theme.bgArtOpacity,
      theme.bgArtOpacity * 0.55,
      theme.bgArtOpacity * 0.55,
    ],
  });

  // 2. Selembar halaman melengkung (gull-wing Bezier) yang membalik anggun melewati jilid (x = 280)
  // Paruh kiri melipat menuju jilid (0.04..0.11)
  const leafLeftW = master.interpolate({
    inputRange: [0, 0.04, 0.075, 0.11, 1],
    outputRange: [212, 212, 130, 4, 4],
  });
  const leafLeftOp = master.interpolate({
    inputRange: [0, 0.03, 0.045, 0.105, 0.115, 1],
    outputRange: [0, 0, 0.85, 0.75, 0, 0],
  });
  // Paruh kanan membuka rebah di halaman kanan (0.11..0.19)
  const leafRightW = master.interpolate({
    inputRange: [0, 0.11, 0.15, 0.19, 1],
    outputRange: [4, 4, 138, 212, 212],
  });
  const leafRightOp = master.interpolate({
    inputRange: [0, 0.108, 0.116, 0.17, 0.205, 1],
    outputRange: [0, 0, 0.85, 0.7, 0, 0],
  });

  // 3. Riak tinta elips halus di mulut botol tinta mahbarah (546, 260) saat pena mencelup (0.20..0.28)
  const rippleScale = master.interpolate({
    inputRange: [0, 0.205, 0.29, 1],
    outputRange: [0.35, 0.4, 1.85, 1.85],
  });
  const rippleOp = master.interpolate({
    inputRange: [0, 0.2, 0.22, 0.29, 1],
    outputRange: [0, 0, 0.9, 0, 0],
  });

  // 4. Lintasan melengkung alami ujung mata pena kaligrafi (Qalam)
  // SVG Qalam berukuran 148x148 dengan ujung mata pena tepat di (14, 134).
  const NX = 14;
  const NY = 134;
  const tPen = [
    0.0,   // Melayang tenang di dekat botol tinta
    0.16,  // Menunggu lembaran kitab selesai terbuka
    0.21,  // Mencelup lembut ke mulut botol tinta (546, 262)
    0.25,  // Mengangkat pena dalam busur melengkung
    0.30,  // Mendarat di awal Baris 1 halaman kanan (448, 160)
    0.35,  // Puncak lengkung Baris 1 (387, 150)
    0.40,  // Akhir Baris 1 (326, 162)
    0.43,  // Mengayun lembut ke awal Baris 2 (462, 198)
    0.485, // Puncak lengkung Baris 2 (385, 186)
    0.54,  // Akhir Baris 2 (308, 202)
    0.57,  // Mengayun ke awal Baris 3 (462, 236)
    0.62,  // Puncak lengkung Baris 3 (398, 225)
    0.67,  // Akhir Baris 3 (334, 238)
    0.71,  // Melayang menyeberangi jilid ke awal Baris 4 halaman kiri (252, 162)
    0.76,  // Puncak lengkung Baris 4 (176, 149)
    0.81,  // Akhir Baris 4 (100, 160)
    0.835, // Mengayun ke awal Baris 5 halaman kiri (252, 200)
    0.875, // Puncak lengkung Baris 5 (188, 188)
    0.91,  // Akhir Baris 5 (124, 198)
    0.97,  // Mengangkat pena kembali tenang ke atas botol tinta
    1.0,
  ];

  const penX = master.interpolate({
    inputRange: tPen,
    outputRange: [
      554 - NX,
      550 - NX,
      546 - NX,
      504 - NX,
      448 - NX,
      387 - NX,
      326 - NX,
      462 - NX,
      385 - NX,
      308 - NX,
      462 - NX,
      398 - NX,
      334 - NX,
      252 - NX,
      176 - NX,
      100 - NX,
      252 - NX,
      188 - NX,
      124 - NX,
      554 - NX,
      554 - NX,
    ],
  });

  const penY = master.interpolate({
    inputRange: tPen,
    outputRange: [
      222 - NY,
      226 - NY,
      262 - NY, // mencelup ke mahbarah
      186 - NY, // busur melayang ke halaman kitab
      160 - NY,
      149 - NY, // mengikuti lengkung atas halaman kitab
      162 - NY,
      198 - NY,
      185 - NY,
      202 - NY,
      236 - NY,
      224 - NY,
      238 - NY,
      162 - NY,
      148 - NY,
      160 - NY,
      200 - NY,
      187 - NY,
      198 - NY,
      222 - NY,
      222 - NY,
    ],
  });

  const penRot = master.interpolate({
    inputRange: tPen,
    outputRange: [
      "6deg",
      "3deg",
      "-9deg",
      "8deg",
      "1deg",
      "-3.5deg",
      "2deg",
      "1deg",
      "-3.5deg",
      "2deg",
      "1deg",
      "-3deg",
      "2deg",
      "1deg",
      "-3.5deg",
      "2deg",
      "1deg",
      "-3deg",
      "2deg",
      "6deg",
      "6deg",
    ],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Sapuan cahaya lembut (tanpa bingkai kotak & tanpa gambar di pojok atas) */}
      <Animated.View
        style={{
          position: "absolute",
          width: screenW * 0.9,
          height: screenW * 0.9,
          borderRadius: screenW * 0.45,
          top: -screenW * 0.35,
          right: -screenW * 0.25,
          backgroundColor: theme.washB,
          transform: [{ translateY: floatY }],
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          width: screenW * 0.85,
          height: screenW * 0.85,
          borderRadius: screenW * 0.43,
          bottom: -screenW * 0.3,
          left: -screenW * 0.25,
          backgroundColor: theme.washA,
        }}
      />

      {/* ══════════════════════════════════════════════════════════════════
          BACKGROUND BESAR KITAB ORGANIK, BOTOL TINTA, & PENA MENULIS
          ══════════════════════════════════════════════════════════════════ */}
      <View
        style={{
          position: "absolute",
          left: (screenW - DESIGN_W) / 2,
          top: (screenH - DESIGN_H) / 2 + 24,
          width: DESIGN_W,
          height: DESIGN_H,
          transform: [{ scale: artScale }],
        }}
      >
        <Animated.View
          style={{
            width: DESIGN_W,
            height: DESIGN_H,
            opacity: bookCycleOpacity,
            transform: [{ translateY: floatY }, { rotate: gentleTilt }],
          }}
        >
          {/* Bagian Kitab yang Mekar Alami */}
          <Animated.View
            style={{
              width: DESIGN_W,
              height: DESIGN_H,
              transform: [{ scaleX: bookOpenScaleX }, { scaleY: bookOpenScaleY }],
            }}
          >
            <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 440">
              {/* 1. Sampul Kulit Klasik Melengkung (Gull-Wing Arched Cover) */}
              <Path
                d="M 280 138 C 218 106, 124 104, 48 134 C 42 204, 40 272, 46 342 C 124 314, 218 318, 280 352 C 342 318, 436 314, 514 342 C 520 272, 518 204, 512 134 C 436 104, 342 106, 280 138 Z"
                fill={theme.coverFill}
                stroke={theme.coverStroke}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />

              {/* 2. Lapisan Lembaran Kertas Bertumpuk Alami (Fanned Sheets Kiri & Kanan) */}
              <Path
                d="M 280 134 C 220 100, 130 98, 56 126 C 51 194, 50 262, 55 331 C 130 304, 220 308, 280 342 C 340 308, 430 304, 505 331 C 510 262, 509 194, 504 126 C 430 98, 340 100, 280 134 Z"
                fill={theme.pageFanFill}
                stroke={theme.pageStroke}
                strokeWidth="1.2"
              />
              <Path
                d="M 61 323 C 134 296, 222 300, 280 334 C 338 300, 426 296, 499 323"
                fill="none"
                stroke={theme.pageStroke}
                strokeWidth="1.1"
              />

              {/* 3. Halaman Utama Terbuka Melengkung Luwes (Bukan Kotak Kaku) */}
              {/* Halaman Kiri */}
              <Path
                d="M 280 128 C 224 92, 136 90, 66 118 C 61 184, 60 248, 65 314 C 136 288, 224 292, 280 326 Z"
                fill={theme.pageFill}
                stroke={theme.pageStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Halaman Kanan */}
              <Path
                d="M 280 128 C 336 92, 424 90, 494 118 C 499 184, 500 248, 495 314 C 424 288, 336 292, 280 326 Z"
                fill={theme.pageFill}
                stroke={theme.pageStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Bayangan lembut cekungan tengah jilid kitab */}
              <Path
                d="M 280 128 C 272 122, 266 118, 262 116 L 262 316 C 268 319, 274 322, 280 326 C 286 322, 292 319, 298 316 L 298 116 C 294 118, 288 122, 280 128 Z"
                fill={theme.spineShadow}
              />
              <Path
                d="M 280 128 L 280 328"
                stroke={theme.coverStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
              />

              {/* Bingkai Hias Margin Dalam Halaman Kitab (Melengkung Mengikuti Kertas) */}
              <Path
                d="M 262 136 C 214 108, 142 106, 84 128 C 80 184, 80 238, 84 294 C 142 272, 214 276, 262 304 Z"
                fill="none"
                stroke={theme.pageMargin}
                strokeWidth="1"
              />
              <Path
                d="M 298 136 C 346 108, 418 106, 476 128 C 480 184, 480 238, 476 294 C 418 272, 346 276, 298 304 Z"
                fill="none"
                stroke={theme.pageMargin}
                strokeWidth="1"
              />

              {/* Pita Sutra Pembatas Kitab Melengkung S-Curve Alami */}
              <Path
                d="M 280 326 C 278 352, 262 372, 266 402 L 276 393 L 285 405 C 283 375, 284 352, 280 326 Z"
                fill={theme.pageMargin}
                stroke={theme.inkGold}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </Svg>

            {/* 4. Animasi Lembar Halaman Melengkung yang Membalik Halus */}
            {/* Paruh kiri lembar membalik menuju tengah */}
            <Animated.View
              style={{
                position: "absolute",
                right: DESIGN_W - 280,
                top: 86,
                width: leafLeftW,
                height: 246,
                opacity: leafLeftOp,
                overflow: "hidden",
              }}
            >
              <Svg width={216} height={246} viewBox="64 86 216 246" style={{ position: "absolute", right: 0 }}>
                <Path
                  d="M 280 128 C 228 88, 142 88, 72 116 C 68 182, 68 246, 72 310 C 142 284, 228 288, 280 326 Z"
                  fill={theme.pageFanFill}
                  stroke={theme.inkGold}
                  strokeWidth="1.3"
                />
              </Svg>
            </Animated.View>

            {/* Paruh kanan lembar rebah membuka */}
            <Animated.View
              style={{
                position: "absolute",
                left: 280,
                top: 86,
                width: leafRightW,
                height: 246,
                opacity: leafRightOp,
                overflow: "hidden",
              }}
            >
              <Svg width={216} height={246} viewBox="280 86 216 246">
                <Path
                  d="M 280 128 C 332 88, 418 88, 488 116 C 492 182, 492 246, 488 310 C 418 284, 332 288, 280 326 Z"
                  fill={theme.pageFanFill}
                  stroke={theme.inkGold}
                  strokeWidth="1.3"
                />
              </Svg>
            </Animated.View>

            {/* 5. Goresan Tinta Kaligrafi Melengkung (Bukan Garis Lurus Kaku) */}
            {/* Baris 1 — Judul Bab Tinta Emas di Halaman Kanan (x: 326..448, y: 138..172) */}
            <CalligraphicInkLine
              master={master}
              rightEdge={448}
              top={138}
              fullWidth={122}
              height={34}
              t0={0.30}
              t1={0.40}
            >
              <Svg width={122} height={34} viewBox="326 138 122 34">
                <Path
                  d="M 446 160 C 430 153, 416 155, 404 151 C 392 147, 380 152, 366 151 C 352 150, 338 156, 328 162"
                  fill="none"
                  stroke={theme.inkGold}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <Circle cx="418" cy="146" r="1.4" fill={theme.inkGold} />
                <Circle cx="374" cy="144" r="1.3" fill={theme.inkGold} />
                <Circle cx="348" cy="160" r="1.3" fill={theme.inkGold} />
              </Svg>
            </CalligraphicInkLine>

            {/* Baris 2 — Matan Kaligrafi Halaman Kanan (x: 308..462, y: 174..212) */}
            <CalligraphicInkLine
              master={master}
              rightEdge={462}
              top={174}
              fullWidth={154}
              height={38}
              t0={0.43}
              t1={0.54}
            >
              <Svg width={154} height={38} viewBox="308 174 154 38">
                <Path
                  d="M 460 198 C 442 190, 428 192, 414 187 M 404 186 C 388 183, 374 188, 358 187 M 348 189 C 334 191, 320 196, 310 202"
                  fill="none"
                  stroke={theme.inkScript}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <Circle cx="434" cy="184" r="1.2" fill={theme.inkScript} />
                <Circle cx="386" cy="179" r="1.2" fill={theme.inkScript} />
                <Circle cx="368" cy="193" r="1.2" fill={theme.inkScript} />
                <Circle cx="328" cy="188" r="1.2" fill={theme.inkScript} />
              </Svg>
            </CalligraphicInkLine>

            {/* Baris 3 — Matan Kaligrafi Halaman Kanan (x: 334..462, y: 212..248) */}
            <CalligraphicInkLine
              master={master}
              rightEdge={462}
              top={212}
              fullWidth={128}
              height={36}
              t0={0.57}
              t1={0.67}
            >
              <Svg width={128} height={36} viewBox="334 212 128 36">
                <Path
                  d="M 460 236 C 440 228, 424 230, 408 225 M 398 224 C 380 223, 356 229, 336 238"
                  fill="none"
                  stroke={theme.inkScript}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <Circle cx="428" cy="221" r="1.2" fill={theme.inkScript} />
                <Circle cx="376" cy="219" r="1.2" fill={theme.inkGold} />
              </Svg>
            </CalligraphicInkLine>

            {/* Baris 4 — Syarah Kaligrafi Halaman Kiri (x: 100..252, y: 138..174) */}
            <CalligraphicInkLine
              master={master}
              rightEdge={252}
              top={138}
              fullWidth={152}
              height={36}
              t0={0.71}
              t1={0.81}
            >
              <Svg width={152} height={36} viewBox="100 138 152 36">
                <Path
                  d="M 250 162 C 232 153, 216 154, 200 149 M 190 148 C 172 146, 156 151, 140 150 M 130 152 C 118 154, 108 157, 102 160"
                  fill="none"
                  stroke={theme.inkScript}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <Circle cx="222" cy="146" r="1.2" fill={theme.inkScript} />
                <Circle cx="170" cy="142" r="1.2" fill={theme.inkScript} />
                <Circle cx="148" cy="156" r="1.2" fill={theme.inkScript} />
              </Svg>
            </CalligraphicInkLine>

            {/* Baris 5 — Catatan Emas Penutup Halaman Kiri (x: 124..252, y: 176..212) */}
            <CalligraphicInkLine
              master={master}
              rightEdge={252}
              top={176}
              fullWidth={128}
              height={36}
              t0={0.835}
              t1={0.91}
            >
              <Svg width={128} height={36} viewBox="124 176 128 36">
                <Path
                  d="M 250 200 C 230 191, 212 192, 194 187 M 184 187 C 164 186, 144 191, 126 198"
                  fill="none"
                  stroke={theme.inkGold}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <Circle cx="216" cy="184" r="1.3" fill={theme.inkGold} />
                <Circle cx="160" cy="182" r="1.3" fill={theme.inkGold} />
              </Svg>
            </CalligraphicInkLine>
          </Animated.View>

          {/* 6. Botol Tinta Bulat Klasik (Mahbarah) di Samping Kanan Kitab (Mulut di 546, 260) */}
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 440" style={StyleSheet.absoluteFill}>
            <G>
              {/* Bayangan alas botol tinta */}
              <Ellipse cx="546" cy="340" rx="28" ry="6" fill={theme.spineShadow} />
              {/* Badan botol tinta kaca lengkung (amphora mahbarah, bukan kotak) */}
              <Path
                d="M 535 262 C 534 275, 516 286, 516 310 C 516 329, 528 339, 546 339 C 564 339, 576 329, 576 310 C 576 286, 558 275, 557 262 Z"
                fill={theme.inkwellFill}
                stroke={theme.pageStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Gelombang cairan tinta di dalam botol */}
              <Path
                d="M 519 309 C 530 304, 542 312, 554 308 C 562 305, 569 307, 573 309 C 573 326, 562 335, 546 335 C 530 335, 519 326, 519 309 Z"
                fill={theme.inkwellLiquid}
              />
              {/* Bibir lengkung leher botol tinta */}
              <Ellipse
                cx="546"
                cy="260"
                rx="14"
                ry="4.5"
                fill={theme.pageFill}
                stroke={theme.penGold}
                strokeWidth="1.4"
              />
              {/* Kilau kaca melengkung */}
              <Path
                d="M 526 294 C 523 304, 523 316, 527 324"
                fill="none"
                stroke={theme.penGold}
                strokeOpacity="0.5"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </G>
          </Svg>

          {/* Riak Tinta Elips saat Ujung Qalam Mencelup ke Mulut Botol (546, 260) */}
          <Animated.View
            style={{
              position: "absolute",
              left: 546 - 13,
              top: 260 - 5,
              width: 26,
              height: 10,
              borderRadius: 13,
              borderWidth: 1.3,
              borderColor: theme.penGold,
              opacity: rippleOp,
              transform: [{ scale: rippleScale }],
            }}
          />

          {/* 7. Pena Kaligrafi / Qalam Melengkung Anggun (Ujung Nib di 14, 134) */}
          <Animated.View
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 148,
              height: 148,
              transform: [
                { translateX: penX },
                { translateY: penY },
                { rotate: penRot },
              ],
            }}
          >
            <Svg width={148} height={148} viewBox="0 0 148 148">
              {/* Batang pena kaligrafi / bulu ramping melengkung organik (bukan segitiga kaku) */}
              <Path
                d="M 134 12 C 112 24, 76 58, 34 104 L 42 112 C 86 68, 122 34, 136 15 C 137 13, 136 11, 134 12 Z"
                fill={theme.penShaft}
                stroke={theme.penGold}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              {/* Guratan halus bulu / serat bambu alami di sepanjang pena */}
              <Path
                d="M 132 14 C 105 38, 76 68, 46 98"
                fill="none"
                stroke={theme.penGold}
                strokeOpacity="0.55"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
              {/* Cincin leher pena emas */}
              <Path
                d="M 32 105 C 35 103, 41 109, 40 113 L 35 118 C 32 115, 29 112, 27 110 Z"
                fill={theme.penGold}
              />
              {/* Mata pena kaligrafi miring (beveled qalam nib) meruncing ke (14, 134) */}
              <Path
                d="M 28 111 L 35 118 C 28 124, 21 130, 14 134 C 18 126, 23 118, 28 111 Z"
                fill={theme.pageFill}
                stroke={theme.penGold}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Belahan celah tinta & titik tinta emas di ujung (14, 134) */}
              <Path
                d="M 14 134 L 26 122"
                stroke={theme.penShaft}
                strokeWidth="1"
                strokeLinecap="round"
              />
              <Circle cx="14" cy="134" r="1.8" fill={theme.penGold} />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
});

interface Props {
  onEnter: () => void;
}

export function CinematicLandingPage({ onEnter }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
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

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* ── Background Besar Kitab Organik & Pena Menulis Tinta ─────── */}
      <LargeOrganicBookBackground screenW={screenW} screenH={screenH} theme={t} />

      {/* ── Top Bar Bersih (Tanpa Gambar di Pojok Atas) ─────────────── */}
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
            paddingTop: insets.top + 64,
            paddingBottom: Math.max(insets.bottom, 14) + 68,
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
                fontSize: isCompact ? 17 : 20,
                lineHeight: isCompact ? 26 : 30,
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
                      { color: t.title, fontSize: isCompact ? 18.5 : 22, lineHeight: isCompact ? 32 : 38 },
                    ]}
                  >
                    {item.arabic}
                  </Text>
                )}
                {item.text && (
                  <Text
                    style={[
                      styles.quoteText,
                      { color: t.ink, fontSize: isCompact ? 13.5 : 15 },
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
  openingBrand: { alignItems: "center", width: "100%", marginBottom: 16 },
  logoFrame: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: "#0C2948",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
    overflow: "hidden",
  },
  logoImg: { width: "100%", height: "100%" },
  openingTitle: { fontSize: 25, fontFamily: "Inter_700Bold", letterSpacing: 0.3, marginBottom: 2 },
  openingSub: { fontFamily: "Inter_500Medium", textAlign: "center", width: "100%", paddingHorizontal: 4 },
  tagSection: { alignItems: "center", marginBottom: 14 },
  tagText: { fontSize: 10.5, fontFamily: "Inter_700Bold", letterSpacing: 1.6, textAlign: "center", marginBottom: 8 },
  animatedHairline: { width: 48, height: 1.5, borderRadius: 1 },
  headline: {
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  itemsStack: { width: "100%", gap: 11 },
  motionQuoteCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  quoteArabic: { fontFamily: "Inter_600SemiBold", textAlign: "center" },
  quoteText: { fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  quoteSource: { fontSize: 12, fontFamily: "Inter_500Medium", textAlign: "center", marginTop: 7 },
  finaleCtaWrap: { width: "100%", alignItems: "center", marginTop: 20, gap: 6 },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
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
