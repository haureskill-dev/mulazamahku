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
import Svg, { Circle, Ellipse, G, Line, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { setThemeMode } from "@/services/themeStore";

type SceneMotionKind =
  | "opening-kitab"      // Slide 1: Mihrab majelis & kitab besar yang membuka lembaran awal
  | "writing-ink"        // Slide 2: Zoom dekat halaman kitab, botol tinta, & pena menulis rapi tanpa titik
  | "tiered-volumes"     // Slide 3: Tiga tumpukan jilid kitab bertahap (dasar -> menengah -> puncak)
  | "rihal-adab"         // Slide 4: Meja lipat rihal guru & lentera majelis yang teduh
  | "growing-barakah"    // Slide 5: Lembaran suhuf & tunas pohon ilmu yang tumbuh bertahap (من ثبت نبت)
  | "halaqah-companion"; // Slide 6: Kitab rujukan guru, buku catatan rapi, & pena bersanding dalam halaqah

interface MotionItem {
  arabic?: string;
  text?: string;
  source?: string;
}

interface MotionScene {
  id: string;
  tag: string;
  motionKind: SceneMotionKind;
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
    motionKind: "opening-kitab",
    durationMs: 8200,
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
    motionKind: "writing-ink",
    durationMs: 9200,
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
    motionKind: "tiered-volumes",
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
    motionKind: "rihal-adab",
    durationMs: 8400,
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
    motionKind: "growing-barakah",
    durationMs: 8400,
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
    motionKind: "halaqah-companion",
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

const THEMES = {
  light: {
    bg: "#FCFBF7",
    washA: "rgba(119,147,171,0.08)",
    washB: "rgba(224,197,143,0.14)",
    bgArtOpacity: 0.36,
    coverFill: "rgba(50,86,117,0.15)",
    coverStroke: "rgba(12,41,72,0.38)",
    pageFill: "rgba(255,253,247,0.94)",
    pageFanFill: "rgba(244,238,226,0.88)",
    pageStroke: "rgba(50,86,117,0.34)",
    pageMargin: "rgba(201,154,71,0.28)",
    spineShadow: "rgba(12,41,72,0.10)",
    archStroke: "rgba(50,86,117,0.22)",
    inkGold: "rgba(184,134,45,0.84)",
    inkScript: "rgba(27,54,93,0.58)",
    penShaft: "rgba(12,41,72,0.74)",
    penGold: "rgba(184,134,45,0.88)",
    inkwellFill: "rgba(119,147,171,0.18)",
    inkwellLiquid: "rgba(12,41,72,0.48)",
    glowWarm: "rgba(224,197,143,0.22)",
    title: "#0C2948",
    ink: "#152638",
    muted: "#4A6075",
    accent: "#A87D32",
    hairline: "rgba(201,154,71,0.65)",
    card: "rgba(255,255,255,0.72)",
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
    bgArtOpacity: 0.34,
    coverFill: "rgba(35,60,90,0.46)",
    coverStroke: "rgba(230,193,122,0.40)",
    pageFill: "rgba(19,37,58,0.90)",
    pageFanFill: "rgba(25,47,73,0.84)",
    pageStroke: "rgba(170,196,220,0.34)",
    pageMargin: "rgba(230,193,122,0.26)",
    spineShadow: "rgba(0,0,0,0.28)",
    archStroke: "rgba(170,196,220,0.20)",
    inkGold: "rgba(230,193,122,0.86)",
    inkScript: "rgba(215,227,238,0.62)",
    penShaft: "rgba(225,235,244,0.80)",
    penGold: "rgba(230,193,122,0.88)",
    inkwellFill: "rgba(119,147,171,0.22)",
    inkwellLiquid: "rgba(230,193,122,0.46)",
    glowWarm: "rgba(230,193,122,0.12)",
    title: "#F5F0E9",
    ink: "#EDE7DC",
    muted: "#B6C6D6",
    accent: "#DFC082",
    hairline: "rgba(223,192,130,0.60)",
    card: "rgba(14,28,44,0.70)",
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

const DESIGN_W = 600;
const DESIGN_H = 480;

/* ──────────────────────────────────────────────────────────────────────────
 * SmoothInkLine — Garis tulisan bersih, sejajar, & rapi mengikuti lengkung
 * kertas kitab (TANPA titik-titik/pecahan garis agar tidak acak-acakan),
 * terungkap mulus dari kanan ke kiri mengikuti ujung pena.
 * ────────────────────────────────────────────────────────────────────────── */
function SmoothInkLine({
  act,
  rightEdge,
  top,
  fullWidth,
  height,
  t0,
  t1,
  pathD,
  color,
  strokeWidth = 2.1,
}: {
  act: Animated.Value;
  rightEdge: number;
  top: number;
  fullWidth: number;
  height: number;
  t0: number;
  t1: number;
  pathD: string;
  color: string;
  strokeWidth?: number;
}) {
  const revealW = act.interpolate({
    inputRange: [0, t0, t1, 1],
    outputRange: [0, 0, fullWidth, fullWidth],
  });
  const op = act.interpolate({
    inputRange: [0, Math.max(0, t0 - 0.005), t0 + 0.015, 1],
    outputRange: [0, 0, 1, 1],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        right: DESIGN_W - rightEdge,
        top,
        width: revealW,
        height,
        opacity: op,
        overflow: "hidden",
      }}
    >
      <View style={{ position: "absolute", right: 0, top: 0, width: fullWidth, height }}>
        <Svg
          width={fullWidth}
          height={height}
          viewBox={`${rightEdge - fullWidth} ${top} ${fullWidth} ${height}`}
        >
          <Path
            d={pathD}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </Animated.View>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * ThemedSceneArtwork — 6 Motion Graphic Besar Bertema Penuntut Ilmu yang
 * berbeda sesuai bahasan masing-masing slide landing page:
 *   1. opening-kitab     : Pintu lengkung majelis & kitab besar membuka halaman
 *   2. writing-ink       : Zoom dekat halaman kitab, botol tinta, & pena menulis rapi
 *   3. tiered-volumes    : Tiga jilid kitab tersusun bertahap dari dasar ke puncak
 *   4. rihal-adab        : Meja lipat rihal guru & lentera majelis yang mengayun teduh
 *   5. growing-barakah   : Suhuf terbuka & tunas pohon ilmu tumbuh (من ثبت نبت)
 *   6. halaqah-companion : Kitab rujukan guru, buku catatan rapi, & pena dalam halaqah
 * ────────────────────────────────────────────────────────────────────────── */
const ThemedSceneArtwork = memo(function ThemedSceneArtwork({
  kind,
  act,
  breathe,
  theme,
}: {
  kind: SceneMotionKind;
  act: Animated.Value;
  breathe: Animated.Value;
  theme: Theme;
}) {
  const floatY = breathe.interpolate({ inputRange: [0, 1], outputRange: [4, -5] });
  const swayDeg = breathe.interpolate({ inputRange: [0, 1], outputRange: ["-1.8deg", "1.8deg"] });

  // ── 1. ADEGAN 1: Membuka Kitab di Bawah Lengkung Majelis Ilmu ────────────
  if (kind === "opening-kitab") {
    const spreadScaleX = act.interpolate({
      inputRange: [0, 0.22, 1],
      outputRange: [0.78, 1, 1.03],
    });
    const leaf1LeftW = act.interpolate({
      inputRange: [0, 0.08, 0.20, 1],
      outputRange: [215, 215, 3, 3],
    });
    const leaf1LeftOp = act.interpolate({
      inputRange: [0, 0.06, 0.09, 0.19, 0.21, 1],
      outputRange: [0, 0, 0.85, 0.8, 0, 0],
    });
    const leaf1RightW = act.interpolate({
      inputRange: [0, 0.20, 0.34, 1],
      outputRange: [3, 3, 215, 215],
    });
    const leaf1RightOp = act.interpolate({
      inputRange: [0, 0.195, 0.21, 0.31, 0.38, 1],
      outputRange: [0, 0, 0.85, 0.7, 0, 0],
    });
    // Lembar kedua membalik lembut menyusul
    const leaf2LeftW = act.interpolate({
      inputRange: [0, 0.36, 0.48, 1],
      outputRange: [215, 215, 3, 3],
    });
    const leaf2LeftOp = act.interpolate({
      inputRange: [0, 0.34, 0.37, 0.47, 0.49, 1],
      outputRange: [0, 0, 0.8, 0.75, 0, 0],
    });
    const leaf2RightW = act.interpolate({
      inputRange: [0, 0.48, 0.62, 1],
      outputRange: [3, 3, 215, 215],
    });
    const leaf2RightOp = act.interpolate({
      inputRange: [0, 0.475, 0.49, 0.59, 0.66, 1],
      outputRange: [0, 0, 0.8, 0.65, 0, 0],
    });

    return (
      <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
        {/* Lengkung gerbang majelis ilmu yang teduh di latar */}
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480" style={StyleSheet.absoluteFill}>
          <Path
            d="M 118 420 L 118 206 C 118 106, 210 46, 300 32 C 390 46, 482 106, 482 206 L 482 420"
            fill="none"
            stroke={theme.archStroke}
            strokeWidth="1.5"
          />
          <Path
            d="M 136 420 L 136 212 C 136 122, 220 66, 300 52 C 380 66, 464 122, 464 212 L 464 420"
            fill="none"
            stroke={theme.pageMargin}
            strokeWidth="1"
          />
          <Circle cx="300" cy="180" r="115" fill={theme.glowWarm} />
        </Svg>

        {/* Kitab besar melengkung yang mekar membuka halaman */}
        <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ scaleX: spreadScaleX }] }}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path
              d="M 300 170 C 232 134, 132 132, 54 164 C 48 238, 46 310, 52 384 C 132 354, 232 358, 300 394 C 368 358, 468 354, 548 384 C 554 310, 552 238, 546 164 C 468 132, 368 134, 300 170 Z"
              fill={theme.coverFill}
              stroke={theme.coverStroke}
              strokeWidth="1.7"
            />
            <Path
              d="M 300 164 C 236 128, 140 126, 64 156 C 58 228, 58 298, 63 372 C 140 344, 236 348, 300 384 C 364 348, 460 344, 537 372 C 542 298, 542 228, 536 156 C 460 126, 364 128, 300 164 Z"
              fill={theme.pageFanFill}
              stroke={theme.pageStroke}
              strokeWidth="1.2"
            />
            {/* Halaman Kiri & Kanan */}
            <Path
              d="M 300 158 C 240 120, 146 118, 74 148 C 69 218, 68 286, 73 356 C 146 328, 240 332, 300 368 Z"
              fill={theme.pageFill}
              stroke={theme.pageStroke}
              strokeWidth="1.5"
            />
            <Path
              d="M 300 158 C 360 120, 454 118, 526 148 C 531 218, 532 286, 527 356 C 454 328, 360 332, 300 368 Z"
              fill={theme.pageFill}
              stroke={theme.pageStroke}
              strokeWidth="1.5"
            />
            {/* Garis baris halaman halus yang rapi & sejajar */}
            <Path d="M 492 196 C 436 174, 366 176, 324 202" fill="none" stroke={theme.pageMargin} strokeWidth="1.4" strokeLinecap="round" />
            <Path d="M 496 232 C 438 210, 366 212, 324 238" fill="none" stroke={theme.archStroke} strokeWidth="1.2" strokeLinecap="round" />
            <Path d="M 496 268 C 438 246, 366 248, 324 274" fill="none" stroke={theme.archStroke} strokeWidth="1.2" strokeLinecap="round" />
            <Path d="M 276 202 C 234 176, 164 174, 108 196" fill="none" stroke={theme.pageMargin} strokeWidth="1.4" strokeLinecap="round" />
            <Path d="M 276 238 C 234 212, 162 210, 104 232" fill="none" stroke={theme.archStroke} strokeWidth="1.2" strokeLinecap="round" />
            <Path d="M 276 274 C 234 248, 162 246, 104 268" fill="none" stroke={theme.archStroke} strokeWidth="1.2" strokeLinecap="round" />

            <Line x1="300" y1="158" x2="300" y2="370" stroke={theme.coverStroke} strokeWidth="1.6" />
            {/* Pita sutra pembatas kitab */}
            <Path
              d="M 300 368 C 297 396, 282 418, 286 448 L 296 439 L 306 451 C 304 420, 304 396, 300 368 Z"
              fill={theme.pageMargin}
              stroke={theme.inkGold}
              strokeWidth="1.3"
            />
          </Svg>

          {/* Lembaran 1 & 2 membalik mulus */}
          <Animated.View style={{ position: "absolute", right: 300, top: 114, width: leaf1LeftW, height: 260, opacity: leaf1LeftOp, overflow: "hidden" }}>
            <Svg width={226} height={260} viewBox="74 114 226 260" style={{ position: "absolute", right: 0 }}>
              <Path d="M 300 158 C 242 118, 150 118, 78 146 C 74 216, 74 284, 78 352 C 150 326, 242 330, 300 368 Z" fill={theme.pageFanFill} stroke={theme.inkGold} strokeWidth="1.3" />
            </Svg>
          </Animated.View>
          <Animated.View style={{ position: "absolute", left: 300, top: 114, width: leaf1RightW, height: 260, opacity: leaf1RightOp, overflow: "hidden" }}>
            <Svg width={226} height={260} viewBox="300 114 226 260">
              <Path d="M 300 158 C 358 118, 450 118, 522 146 C 526 216, 526 284, 522 352 C 450 326, 358 330, 300 368 Z" fill={theme.pageFanFill} stroke={theme.inkGold} strokeWidth="1.3" />
            </Svg>
          </Animated.View>

          <Animated.View style={{ position: "absolute", right: 300, top: 114, width: leaf2LeftW, height: 260, opacity: leaf2LeftOp, overflow: "hidden" }}>
            <Svg width={226} height={260} viewBox="74 114 226 260" style={{ position: "absolute", right: 0 }}>
              <Path d="M 300 158 C 242 118, 150 118, 78 146 C 74 216, 74 284, 78 352 C 150 326, 242 330, 300 368 Z" fill={theme.pageFill} stroke={theme.inkGold} strokeWidth="1.2" />
            </Svg>
          </Animated.View>
          <Animated.View style={{ position: "absolute", left: 300, top: 114, width: leaf2RightW, height: 260, opacity: leaf2RightOp, overflow: "hidden" }}>
            <Svg width={226} height={260} viewBox="300 114 226 260">
              <Path d="M 300 158 C 358 118, 450 118, 522 146 C 526 216, 526 284, 522 352 C 450 326, 358 330, 300 368 Z" fill={theme.pageFill} stroke={theme.inkGold} strokeWidth="1.2" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    );
  }

  // ── 2. ADEGAN 2: Zoom Dekat Halaman Kitab, Botol Tinta, & Pena Menulis Rapi (TANPA TITIK) ──
  if (kind === "writing-ink") {
    const rippleScale = act.interpolate({
      inputRange: [0, 0.08, 0.20, 1],
      outputRange: [0.35, 0.4, 1.9, 1.9],
    });
    const rippleOp = act.interpolate({
      inputRange: [0, 0.075, 0.10, 0.20, 1],
      outputRange: [0, 0, 0.9, 0, 0],
    });

    // Ujung mata pena di (14, 134) dalam kotak SVG 148x148
    const NX = 14;
    const NY = 134;
    const tPen = [
      0.0,   // Di atas botol tinta
      0.09,  // Mencelup ke mulut botol tinta (512, 292)
      0.16,  // Mengangkat pena dalam busur lembut
      0.22,  // Awal Baris 1 (418, 168)
      0.30,  // Puncak lengkung Baris 1 (310, 152)
      0.38,  // Akhir Baris 1 (202, 170)
      0.42,  // Pindah lembut ke awal Baris 2 (432, 210)
      0.50,  // Puncak lengkung Baris 2 (310, 194)
      0.58,  // Akhir Baris 2 (188, 212)
      0.62,  // Pindah lembut ke awal Baris 3 (432, 252)
      0.70,  // Puncak lengkung Baris 3 (310, 236)
      0.78,  // Akhir Baris 3 (188, 254)
      0.82,  // Pindah ke awal Baris 4 (432, 294)
      0.89,  // Puncak lengkung Baris 4 (336, 280)
      0.95,  // Akhir Baris 4 (242, 292)
      1.0,
    ];

    const penX = act.interpolate({
      inputRange: tPen,
      outputRange: [
        520 - NX,
        512 - NX,
        472 - NX,
        418 - NX,
        310 - NX,
        202 - NX,
        432 - NX,
        310 - NX,
        188 - NX,
        432 - NX,
        310 - NX,
        188 - NX,
        432 - NX,
        336 - NX,
        242 - NX,
        236 - NX,
      ],
    });
    const penY = act.interpolate({
      inputRange: tPen,
      outputRange: [
        246 - NY,
        292 - NY,
        206 - NY,
        168 - NY,
        152 - NY,
        170 - NY,
        210 - NY,
        194 - NY,
        212 - NY,
        252 - NY,
        236 - NY,
        254 - NY,
        294 - NY,
        280 - NY,
        292 - NY,
        284 - NY,
      ],
    });
    const penRot = act.interpolate({
      inputRange: tPen,
      outputRange: [
        "5deg",
        "-8deg",
        "7deg",
        "1deg",
        "-2.5deg",
        "1.5deg",
        "1deg",
        "-2.5deg",
        "1.5deg",
        "1deg",
        "-2.5deg",
        "1.5deg",
        "1deg",
        "-2deg",
        "1.5deg",
        "3deg",
      ],
    });

    return (
      <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
        {/* Halaman Kitab Close-Up Besar Melengkung Alami + Botol Tinta Mahbarah */}
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
          {/* Sampul & satu halaman besar kitab close-up */}
          <Path
            d="M 118 128 C 224 90, 396 90, 488 128 C 495 218, 496 306, 488 392 C 396 356, 224 356, 118 392 C 110 306, 111 218, 118 128 Z"
            fill={theme.coverFill}
            stroke={theme.coverStroke}
            strokeWidth="1.6"
          />
          <Path
            d="M 132 122 C 232 86, 388 86, 476 122 C 482 208, 483 292, 476 378 C 388 344, 232 344, 132 378 C 125 292, 126 208, 132 122 Z"
            fill={theme.pageFill}
            stroke={theme.pageStroke}
            strokeWidth="1.5"
          />
          {/* Bingkai margin ganda halaman kitab yang rapi */}
          <Path
            d="M 154 138 C 242 108, 378 108, 456 138 C 460 212, 460 282, 456 354 C 378 326, 242 326, 154 354 Z"
            fill="none"
            stroke={theme.pageMargin}
            strokeWidth="1.1"
          />

          {/* Botol Tinta Bulat Klasik (Mahbarah) di Kanan Bawah (Mulut di 512, 290) */}
          <G>
            <Ellipse cx="512" cy="376" rx="30" ry="6.5" fill={theme.spineShadow} />
            <Path
              d="M 500 292 C 498 306, 478 318, 478 344 C 478 365, 492 376, 512 376 C 532 376, 546 365, 546 344 C 546 318, 526 306, 524 292 Z"
              fill={theme.inkwellFill}
              stroke={theme.pageStroke}
              strokeWidth="1.5"
            />
            <Path
              d="M 482 343 C 494 338, 508 346, 522 341 C 530 338, 537 340, 542 343 C 542 361, 530 372, 512 372 C 494 372, 482 361, 482 343 Z"
              fill={theme.inkwellLiquid}
            />
            <Ellipse cx="512" cy="290" rx="15" ry="4.8" fill={theme.pageFill} stroke={theme.penGold} strokeWidth="1.4" />
          </G>
        </Svg>

        {/* Riak tinta lembut saat mencelup */}
        <Animated.View
          style={{
            position: "absolute",
            left: 512 - 14,
            top: 290 - 5,
            width: 28,
            height: 10,
            borderRadius: 14,
            borderWidth: 1.3,
            borderColor: theme.penGold,
            opacity: rippleOp,
            transform: [{ scale: rippleScale }],
          }}
        />

        {/* 4 Baris Tulisan Tinta Bersih, Rapi, & Sejajar Lengkung Kertas (TANPA TITIK SAMA SEKALI) */}
        <SmoothInkLine
          act={act}
          rightEdge={418}
          top={142}
          fullWidth={216}
          height={36}
          t0={0.22}
          t1={0.38}
          pathD="M 418 168 C 352 148, 268 148, 202 170"
          color={theme.inkGold}
          strokeWidth={2.5}
        />
        <SmoothInkLine
          act={act}
          rightEdge={432}
          top={184}
          fullWidth={244}
          height={36}
          t0={0.42}
          t1={0.58}
          pathD="M 432 210 C 356 188, 264 188, 188 212"
          color={theme.inkScript}
          strokeWidth={2}
        />
        <SmoothInkLine
          act={act}
          rightEdge={432}
          top={226}
          fullWidth={244}
          height={36}
          t0={0.62}
          t1={0.78}
          pathD="M 432 252 C 356 230, 264 230, 188 254"
          color={theme.inkScript}
          strokeWidth={2}
        />
        <SmoothInkLine
          act={act}
          rightEdge={432}
          top={268}
          fullWidth={190}
          height={36}
          t0={0.82}
          t1={0.95}
          pathD="M 432 294 C 370 275, 302 276, 242 292"
          color={theme.inkGold}
          strokeWidth={2.1}
        />

        {/* Pena Qalam Melengkung Halus */}
        <Animated.View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 148,
            height: 148,
            transform: [{ translateX: penX }, { translateY: penY }, { rotate: penRot }],
          }}
        >
          <Svg width={148} height={148} viewBox="0 0 148 148">
            <Path
              d="M 134 12 C 112 24, 76 58, 34 104 L 42 112 C 86 68, 122 34, 136 15 C 137 13, 136 11, 134 12 Z"
              fill={theme.penShaft}
              stroke={theme.penGold}
              strokeWidth="1.1"
            />
            <Path d="M 32 105 C 35 103, 41 109, 40 113 L 35 118 L 27 110 Z" fill={theme.penGold} />
            <Path
              d="M 28 111 L 35 118 C 28 124, 21 130, 14 134 C 18 126, 23 118, 28 111 Z"
              fill={theme.pageFill}
              stroke={theme.penGold}
              strokeWidth="1.3"
            />
            <Line x1="14" y1="134" x2="26" y2="122" stroke={theme.penShaft} strokeWidth="1" />
          </Svg>
        </Animated.View>
      </Animated.View>
    );
  }

  // ── 3. ADEGAN 3: Tiga Jengkal Ilmu — Jilid Kitab Tersusun Bertahap & Tawadhu ──
  if (kind === "tiered-volumes") {
    const tier1Y = act.interpolate({ inputRange: [0, 0.16, 1], outputRange: [26, 0, 0] });
    const tier1Op = act.interpolate({ inputRange: [0, 0.14, 1], outputRange: [0.2, 1, 1] });

    const tier2Y = act.interpolate({ inputRange: [0, 0.14, 0.34, 1], outputRange: [30, 30, 0, 0] });
    const tier2Op = act.interpolate({ inputRange: [0, 0.14, 0.32, 1], outputRange: [0, 0, 1, 1] });

    const tier3Y = act.interpolate({ inputRange: [0, 0.32, 0.54, 1], outputRange: [30, 30, 0, 0] });
    const tier3Op = act.interpolate({ inputRange: [0, 0.32, 0.52, 1], outputRange: [0, 0, 1, 1] });

    const crownBookScale = act.interpolate({ inputRange: [0, 0.50, 0.76, 1], outputRange: [0.84, 0.84, 1, 1.02] });
    const crownBookOp = act.interpolate({ inputRange: [0, 0.50, 0.72, 1], outputRange: [0, 0, 1, 1] });

    return (
      <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
        {/* Halo lembut di belakang tumpukan kitab */}
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480" style={StyleSheet.absoluteFill}>
          <Circle cx="300" cy="248" r="165" fill={theme.glowWarm} />
          <Circle cx="300" cy="248" r="196" fill="none" stroke={theme.archStroke} strokeWidth="1.1" />
        </Svg>

        {/* Jengkal 1 (Ilmu Dasar — Pondasi Bawah Paling Lebar) */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: tier1Op, transform: [{ translateY: tier1Y }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path
              d="M 104 344 C 104 332, 116 324, 134 324 L 466 324 C 484 324, 496 332, 496 344 C 496 356, 484 364, 466 364 L 134 364 C 116 364, 104 356, 104 344 Z"
              fill={theme.coverFill}
              stroke={theme.coverStroke}
              strokeWidth="1.6"
            />
            <Path
              d="M 134 330 L 474 330 C 484 336, 484 352, 474 358 L 134 358 Z"
              fill={theme.pageFill}
              stroke={theme.pageStroke}
              strokeWidth="1.2"
            />
            <Line x1="154" y1="340" x2="462" y2="340" stroke={theme.pageMargin} strokeWidth="1.1" />
            <Line x1="154" y1="348" x2="454" y2="348" stroke={theme.archStroke} strokeWidth="1" />
          </Svg>
        </Animated.View>

        {/* Jengkal 2 (Pertengahan — Tawadhu) */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: tier2Op, transform: [{ translateY: tier2Y }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path
              d="M 134 298 C 134 287, 145 280, 162 280 L 438 280 C 455 280, 466 287, 466 298 C 466 309, 455 316, 438 316 L 162 316 C 145 316, 134 309, 134 298 Z"
              fill={theme.coverFill}
              stroke={theme.inkGold}
              strokeWidth="1.5"
            />
            <Path
              d="M 152 286 L 438 286 C 446 292, 446 304, 438 310 L 152 310 Z"
              fill={theme.pageFanFill}
              stroke={theme.pageStroke}
              strokeWidth="1.2"
            />
            <Line x1="168" y1="298" x2="424" y2="298" stroke={theme.pageMargin} strokeWidth="1.1" />
            {/* Pita pembatas menyelip anggun */}
            <Path d="M 380 316 C 378 330, 370 340, 372 352 L 379 347 L 386 353 C 385 340, 384 328, 380 316 Z" fill={theme.pageMargin} stroke={theme.inkGold} strokeWidth="1.2" />
          </Svg>
        </Animated.View>

        {/* Jengkal 3 (Tingkat Ketiga) */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: tier3Op, transform: [{ translateY: tier3Y }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path
              d="M 164 256 C 164 246, 174 239, 190 239 L 410 239 C 426 239, 436 246, 436 256 C 436 266, 426 273, 410 273 L 190 273 C 174 273, 164 266, 164 256 Z"
              fill={theme.coverFill}
              stroke={theme.coverStroke}
              strokeWidth="1.5"
            />
            <Path
              d="M 188 244 L 416 244 C 422 250, 422 262, 416 268 L 188 268 Z"
              fill={theme.pageFill}
              stroke={theme.pageStroke}
              strokeWidth="1.2"
            />
            <Line x1="204" y1="256" x2="402" y2="256" stroke={theme.archStroke} strokeWidth="1.1" />
          </Svg>
        </Animated.View>

        {/* Puncak: Kitab Terbuka Merunduk Tawadhu di Atas Tiga Jilid */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: crownBookOp, transform: [{ scaleX: crownBookScale }, { scaleY: crownBookScale }] },
          ]}
        >
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path
              d="M 300 156 C 254 128, 188 128, 138 150 C 135 184, 135 206, 138 228 C 188 208, 254 210, 300 236 C 346 210, 412 208, 462 228 C 465 206, 465 184, 462 150 C 412 128, 346 128, 300 156 Z"
              fill={theme.pageFill}
              stroke={theme.inkGold}
              strokeWidth="1.5"
            />
            <Line x1="300" y1="156" x2="300" y2="236" stroke={theme.coverStroke} strokeWidth="1.5" />
            <Path d="M 434 176 C 396 162, 348 164, 318 180" fill="none" stroke={theme.inkGold} strokeWidth="1.5" strokeLinecap="round" />
            <Path d="M 436 198 C 398 184, 348 186, 318 202" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
            <Path d="M 282 180 C 252 164, 204 162, 166 176" fill="none" stroke={theme.inkGold} strokeWidth="1.5" strokeLinecap="round" />
            <Path d="M 282 202 C 252 186, 202 184, 164 198" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
          </Svg>
        </Animated.View>
      </Animated.View>
    );
  }

  // ── 4. ADEGAN 4: Adab di Hadapan Guru — Meja Lipat Rihal & Lentera Majelis ──
  if (kind === "rihal-adab") {
    const rihalOpen = act.interpolate({ inputRange: [0, 0.28, 1], outputRange: [0.86, 1, 1.03] });
    const glowScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.1] });

    return (
      <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
        {/* Cahaya pelita ilmu yang memancar lembut */}
        <Animated.View
          style={{
            position: "absolute",
            left: 300 - 130,
            top: 40,
            width: 260,
            height: 260,
            borderRadius: 130,
            backgroundColor: theme.glowWarm,
            transform: [{ scale: glowScale }],
          }}
        />

        {/* Lentera Majelis Ilmu (Qindil Klasik) Berayun Sangat Halus */}
        <Animated.View
          style={{
            position: "absolute",
            left: 250,
            top: 10,
            width: 100,
            height: 165,
            transform: [{ rotate: swayDeg }],
          }}
        >
          <Svg width={100} height={165} viewBox="0 0 100 165">
            <Line x1="50" y1="0" x2="50" y2="48" stroke={theme.inkGold} strokeWidth="1.4" />
            <Circle cx="50" cy="52" r="4" fill="none" stroke={theme.inkGold} strokeWidth="1.4" />
            {/* Kubah & kaca lengkung qindil */}
            <Path
              d="M 34 72 C 34 61, 42 56, 50 56 C 58 56, 66 61, 66 72 Z"
              fill={theme.coverFill}
              stroke={theme.inkGold}
              strokeWidth="1.4"
            />
            <Path
              d="M 30 72 L 70 72 C 74 92, 66 114, 58 126 L 42 126 C 34 114, 26 92, 30 72 Z"
              fill={theme.pageFill}
              stroke={theme.inkGold}
              strokeWidth="1.5"
            />
            {/* Nyala pelita tenang di dalam lentera */}
            <Path
              d="M 50 88 C 55 96, 55 105, 50 109 C 45 105, 45 96, 50 88 Z"
              fill={theme.inkGold}
            />
            <Path d="M 42 126 L 58 126 L 50 138 Z" fill={theme.coverFill} stroke={theme.inkGold} strokeWidth="1.3" />
          </Svg>
        </Animated.View>

        {/* Meja Lipat Kayu Rihal & Kitab Guru */}
        <Animated.View
          style={{
            width: DESIGN_W,
            height: DESIGN_H,
            transform: [{ scaleX: rihalOpen }],
          }}
        >
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            {/* Alas majelis */}
            <Ellipse cx="300" cy="404" rx="210" ry="12" fill={theme.spineShadow} />
            {/* Papan silang rihal kayu ukir */}
            <Path
              d="M 148 402 L 422 252 L 434 268 L 166 410 Z"
              fill={theme.coverFill}
              stroke={theme.coverStroke}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <Path
              d="M 452 402 L 178 252 L 166 268 L 434 410 Z"
              fill={theme.coverFill}
              stroke={theme.coverStroke}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Kitab terbuka anggun di atas rihal */}
            <Path
              d="M 300 286 C 238 256, 166 240, 114 252 L 136 210 C 188 200, 248 216, 300 246 C 352 216, 412 200, 464 210 L 486 252 C 434 240, 362 256, 300 286 Z"
              fill={theme.pageFill}
              stroke={theme.inkGold}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <Path
              d="M 122 258 C 174 246, 242 262, 300 294 C 358 262, 426 246, 478 258"
              fill="none"
              stroke={theme.pageStroke}
              strokeWidth="1.4"
            />
            <Line x1="300" y1="246" x2="300" y2="294" stroke={theme.coverStroke} strokeWidth="1.6" />
          </Svg>
        </Animated.View>
      </Animated.View>
    );
  }

  // ── 5. ADEGAN 5: Keberkahan Waktu & Usia — Suhuf & Tunas Ilmu Tumbuh (من ثبت نبت) ──
  if (kind === "growing-barakah") {
    // Tunas & dahan ilmu tumbuh perlahan ke atas dari kitab yang menetap
    const stemRevealH = act.interpolate({
      inputRange: [0, 0.08, 0.55, 1],
      outputRange: [0, 10, 230, 240],
    });
    const leafPair1 = act.interpolate({ inputRange: [0, 0.22, 0.38, 1], outputRange: [0, 0, 1, 1] });
    const leafPair2 = act.interpolate({ inputRange: [0, 0.38, 0.54, 1], outputRange: [0, 0, 1, 1] });
    const leafPair3 = act.interpolate({ inputRange: [0, 0.54, 0.72, 1], outputRange: [0, 0, 1, 1] });
    const crownLeaf = act.interpolate({ inputRange: [0, 0.68, 0.86, 1], outputRange: [0, 0, 1, 1] });

    return (
      <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
          {/* Lingkaran keberkahan lembut di latar */}
          <Circle cx="300" cy="216" r="150" fill={theme.glowWarm} />
          <Circle cx="300" cy="216" r="182" fill="none" stroke={theme.pageMargin} strokeWidth="1" />

          {/* Kitab & Suhuf terbuka yang kokoh menetap sebagai akar di bawah */}
          <Path
            d="M 300 342 C 234 310, 144 308, 76 334 C 72 358, 72 378, 76 398 C 144 374, 234 376, 300 408 C 366 376, 456 374, 524 398 C 528 378, 528 358, 524 334 C 456 308, 366 310, 300 342 Z"
            fill={theme.pageFill}
            stroke={theme.pageStroke}
            strokeWidth="1.6"
          />
          <Path
            d="M 84 406 C 150 382, 236 384, 300 416 C 364 384, 450 382, 516 406"
            fill="none"
            stroke={theme.coverStroke}
            strokeWidth="1.5"
          />
          <Line x1="300" y1="342" x2="300" y2="414" stroke={theme.coverStroke} strokeWidth="1.5" />
          <Path d="M 482 356 C 430 338, 362 340, 322 362" fill="none" stroke={theme.pageMargin} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 278 362 C 238 340, 170 338, 118 356" fill="none" stroke={theme.pageMargin} strokeWidth="1.3" strokeLinecap="round" />
        </Svg>

        {/* Batang Tunas Ilmu Tumbuh Perlahan dari Bawah ke Atas */}
        <Animated.View
          style={{
            position: "absolute",
            left: 220,
            bottom: DESIGN_H - 344,
            width: 160,
            height: stemRevealH,
            overflow: "hidden",
          }}
        >
          <Svg width={160} height={240} viewBox="220 104 160 240" style={{ position: "absolute", bottom: 0 }}>
            <Path
              d="M 300 344 C 298 286, 306 226, 300 122"
              fill="none"
              stroke={theme.inkGold}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Helai Daun Ilmu & Amal Mekar Satu Demi Satu */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: leafPair1, transform: [{ scale: leafPair1 }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path d="M 300 288 C 266 284, 244 262, 250 248 C 272 250, 292 268, 300 288 Z" fill={theme.coverFill} stroke={theme.inkGold} strokeWidth="1.4" />
            <Path d="M 300 274 C 334 270, 356 248, 350 234 C 328 236, 308 254, 300 274 Z" fill={theme.coverFill} stroke={theme.inkGold} strokeWidth="1.4" />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, { opacity: leafPair2, transform: [{ scale: leafPair2 }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path d="M 302 230 C 264 224, 240 198, 248 182 C 272 186, 294 206, 302 230 Z" fill={theme.pageFill} stroke={theme.inkGold} strokeWidth="1.4" />
            <Path d="M 302 214 C 340 208, 364 182, 356 166 C 332 170, 310 190, 302 214 Z" fill={theme.pageFill} stroke={theme.inkGold} strokeWidth="1.4" />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, { opacity: leafPair3, transform: [{ scale: leafPair3 }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path d="M 301 172 C 270 166, 252 144, 258 130 C 278 134, 295 150, 301 172 Z" fill={theme.coverFill} stroke={theme.inkGold} strokeWidth="1.4" />
            <Path d="M 301 160 C 332 154, 350 132, 344 118 C 324 122, 307 138, 301 160 Z" fill={theme.coverFill} stroke={theme.inkGold} strokeWidth="1.4" />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, { opacity: crownLeaf, transform: [{ scale: crownLeaf }] }]}>
          <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
            <Path d="M 300 126 C 288 104, 292 84, 300 74 C 308 84, 312 104, 300 126 Z" fill={theme.pageMargin} stroke={theme.inkGold} strokeWidth="1.5" />
          </Svg>
        </Animated.View>
      </Animated.View>
    );
  }

  // ── 6. ADEGAN 6: Solusi & Sahabat Satu Visi — Halaqah Kitab Rujukan, Catatan, & Pena ──
  const leftJoinX = act.interpolate({ inputRange: [0, 0.35, 1], outputRange: [-22, 0, 0] });
  const rightJoinX = act.interpolate({ inputRange: [0, 0.35, 1], outputRange: [22, 0, 0] });
  const ringScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.04] });

  return (
    <Animated.View style={{ width: DESIGN_W, height: DESIGN_H, transform: [{ translateY: floatY }] }}>
      {/* Lingkaran Halaqah Sahabat Sevisi */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: ringScale }] }]}>
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
          <Circle cx="300" cy="252" r="176" fill={theme.glowWarm} />
          <Circle cx="300" cy="252" r="204" fill="none" stroke={theme.pageMargin} strokeWidth="1.3" />
          <Circle cx="300" cy="252" r="224" fill="none" stroke={theme.archStroke} strokeWidth="1" />
        </Svg>
      </Animated.View>

      {/* Sisi Kiri: Kitab Rujukan Guru Terbuka Anggun */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: leftJoinX }] }]}>
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
          <Path
            d="M 196 190 C 154 166, 98 166, 52 186 C 48 242, 48 296, 52 350 C 98 330, 154 332, 196 356 C 238 332, 294 330, 340 350 C 344 296, 344 242, 340 186 C 294 166, 238 166, 196 190 Z"
            fill={theme.pageFill}
            stroke={theme.pageStroke}
            strokeWidth="1.5"
          />
          <Path
            d="M 56 358 C 100 338, 156 340, 196 364 C 236 340, 292 338, 336 358"
            fill="none"
            stroke={theme.coverStroke}
            strokeWidth="1.5"
          />
          <Line x1="196" y1="190" x2="196" y2="362" stroke={theme.coverStroke} strokeWidth="1.5" />
          <Path d="M 314 218 C 278 202, 234 204, 210 220" fill="none" stroke={theme.inkGold} strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M 316 246 C 280 230, 234 232, 210 248" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 316 274 C 280 258, 234 260, 210 276" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 182 220 C 158 204, 114 202, 78 218" fill="none" stroke={theme.inkGold} strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M 182 248 C 158 232, 112 230, 76 246" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 182 276 C 158 260, 112 258, 76 274" fill="none" stroke={theme.archStroke} strokeWidth="1.3" strokeLinecap="round" />
        </Svg>
      </Animated.View>

      {/* Sisi Kanan: Buku Catatan Murid & Pena Kaligrafi Bersanding Selaras */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: rightJoinX }] }]}>
        <Svg width={DESIGN_W} height={DESIGN_H} viewBox="0 0 600 480">
          {/* Buku catatan melengkung halus */}
          <Path
            d="M 378 170 C 426 158, 488 164, 534 182 C 538 242, 536 304, 528 362 C 482 346, 422 340, 372 352 C 376 292, 378 230, 378 170 Z"
            fill={theme.pageFanFill}
            stroke={theme.inkGold}
            strokeWidth="1.5"
          />
          <Path d="M 506 212 C 468 202, 426 200, 398 206" fill="none" stroke={theme.inkGold} strokeWidth="1.6" strokeLinecap="round" />
          <Path d="M 506 240 C 468 230, 426 228, 398 234" fill="none" stroke={theme.inkScript} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 504 268 C 466 258, 424 256, 396 262" fill="none" stroke={theme.inkScript} strokeWidth="1.3" strokeLinecap="round" />
          <Path d="M 498 296 C 466 288, 432 286, 410 290" fill="none" stroke={theme.inkGold} strokeWidth="1.4" strokeLinecap="round" />

          {/* Pena Qalam bersandar tenang di atas catatan */}
          <Path
            d="M 548 148 C 524 172, 486 218, 444 274 L 452 281 C 494 226, 532 180, 552 152 Z"
            fill={theme.penShaft}
            stroke={theme.penGold}
            strokeWidth="1.1"
          />
          <Path d="M 442 275 L 451 282 L 432 298 Z" fill={theme.pageFill} stroke={theme.penGold} strokeWidth="1.3" />
        </Svg>
      </Animated.View>
    </Animated.View>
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

  // State kamera background: Zoom-in perlahan -> Zoom besar sambil memudar -> Ganti motion graphic berikutnya
  const camZoom = useRef(new Animated.Value(0.92)).current;
  const camOpacity = useRef(new Animated.Value(0)).current;
  const sceneAct = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  // Transisi teks sinkron dengan zoom-fade
  const stageOpacity = useRef(new Animated.Value(1)).current;
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(12)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const headlineFade = useRef(new Animated.Value(0)).current;
  const headlineY = useRef(new Animated.Value(14)).current;
  const itemFades = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const itemYs = useRef([0, 1, 2].map(() => new Animated.Value(16))).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaY = useRef(new Animated.Value(12)).current;

  const transitioningRef = useRef(false);

  // Loop napas lembut sepanjang halaman terbuka
  useEffect(() => {
    const bLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 5200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 5200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    bLoop.start();
    return () => bLoop.stop();
  }, []);

  // Fungsi transisi: Kamera ZOOM-IN sambil MEMUDAR (fade-out), lalu berganti ke motion graphic berikutnya
  const zoomFadeToScene = useCallback(
    (targetIdx: number, fast = false) => {
      if (targetIdx < 0 || targetIdx >= SCENES.length) return;
      if (transitioningRef.current) {
        setSceneIndex(targetIdx);
        return;
      }
      transitioningRef.current = true;
      const outMs = fast ? 520 : 950;

      Animated.parallel([
        Animated.timing(camZoom, {
          toValue: 1.52,
          duration: outMs,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(camOpacity, {
          toValue: 0,
          duration: outMs,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(stageOpacity, {
          toValue: 0,
          duration: Math.round(outMs * 0.8),
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
      ]).start(() => {
        transitioningRef.current = false;
        setSceneIndex(targetIdx);
      });
    },
    [camOpacity, camZoom, stageOpacity]
  );

  // Setiap scene baru muncul: mulai dari zoom 0.92 + pudar -> muncul jelas sambil perlahan push-in zoom ke 1.18
  useEffect(() => {
    transitioningRef.current = false;
    stageOpacity.setValue(1);
    camZoom.setValue(0.92);
    camOpacity.setValue(0);
    sceneAct.setValue(0);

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
      // Background muncul lembut sambil kamera perlahan melakukan zoom-in sinematik
      Animated.timing(camOpacity, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(camZoom, {
        toValue: 1.20,
        duration: scene.durationMs,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: false,
      }),
      // Gerakan internal ilustrasi (membuka kitab / menulis / menyusun jilid / tumbuh tunas)
      Animated.timing(sceneAct, {
        toValue: 1,
        duration: Math.max(scene.durationMs - 1100, 5600),
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: false,
      }),
      // Tipografi muncul bertahap
      Animated.parallel([
        Animated.timing(headerFade, { toValue: 1, duration: 720, easing: ease, useNativeDriver: false }),
        Animated.timing(headerY, { toValue: 0, duration: 720, easing: ease, useNativeDriver: false }),
      ]),
      Animated.timing(lineScale, { toValue: 1, duration: 680, delay: 160, easing: ease, useNativeDriver: false }),
      Animated.parallel([
        Animated.timing(headlineFade, { toValue: 1, duration: 780, delay: 240, easing: ease, useNativeDriver: false }),
        Animated.timing(headlineY, { toValue: 0, duration: 780, delay: 240, easing: ease, useNativeDriver: false }),
      ]),
    ];

    scene.items.forEach((_, i) => {
      const delay = 480 + i * 260;
      anims.push(
        Animated.parallel([
          Animated.timing(itemFades[i], { toValue: 1, duration: 750, delay, easing: ease, useNativeDriver: false }),
          Animated.timing(itemYs[i], { toValue: 0, duration: 750, delay, easing: ease, useNativeDriver: false }),
        ])
      );
    });

    if (scene.isFinal) {
      anims.push(
        Animated.parallel([
          Animated.timing(ctaFade, { toValue: 1, duration: 780, delay: 780, easing: ease, useNativeDriver: false }),
          Animated.timing(ctaY, { toValue: 0, duration: 780, delay: 780, easing: ease, useNativeDriver: false }),
        ])
      );
    }

    const combo = Animated.parallel(anims);
    combo.start();
    return () => combo.stop();
  }, [sceneIndex]);

  // Auto-advance memicu efek Zoom-In + Pudar sebelum pindah ke motion graphic berikutnya
  useEffect(() => {
    if (!autoPlay || scene.isFinal) return;
    const waitMs = Math.max(scene.durationMs - 950, 4500);
    const id = setTimeout(() => {
      if (sceneIndex < SCENES.length - 1) {
        zoomFadeToScene(sceneIndex + 1, false);
      }
    }, waitMs);
    return () => clearTimeout(id);
  }, [sceneIndex, autoPlay, scene.durationMs, scene.isFinal, zoomFadeToScene]);

  const goNext = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex < SCENES.length - 1) {
      zoomFadeToScene(sceneIndex + 1, true);
    }
  }, [sceneIndex, zoomFadeToScene]);

  const goPrev = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex > 0) {
      zoomFadeToScene(sceneIndex - 1, true);
    }
  }, [sceneIndex, zoomFadeToScene]);

  const handleEnter = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onEnter();
  };

  const handleReplay = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setAutoPlay(true);
    zoomFadeToScene(0, true);
  };

  const toggleTheme = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setThemeMode(isDark ? "light" : "dark");
  };

  // Ukuran dasar background dibuat besar & imersif (di-zoom memenuhi layar)
  const baseTargetW = Math.min(Math.max(screenW * 1.24, 490), 860);
  const baseArtScale = baseTargetW / DESIGN_W;
  const effectiveBgOpacity = camOpacity.interpolate({
    inputRange: [0, 1],
    outputRange: [0, t.bgArtOpacity],
  });

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* ── Lapisan Motion Graphic Besar dengan Efek Kamera Zoom & Pudar ── */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={{
            position: "absolute",
            width: screenW * 0.9,
            height: screenW * 0.9,
            borderRadius: screenW * 0.45,
            top: -screenW * 0.35,
            right: -screenW * 0.25,
            backgroundColor: t.washB,
          }}
        />
        <View
          style={{
            position: "absolute",
            width: screenW * 0.85,
            height: screenW * 0.85,
            borderRadius: screenW * 0.43,
            bottom: -screenW * 0.3,
            left: -screenW * 0.25,
            backgroundColor: t.washA,
          }}
        />

        <View
          style={{
            position: "absolute",
            left: (screenW - DESIGN_W) / 2,
            top: (screenH - DESIGN_H) / 2 + 16,
            width: DESIGN_W,
            height: DESIGN_H,
            transform: [{ scale: baseArtScale }],
          }}
        >
          <Animated.View
            style={{
              width: DESIGN_W,
              height: DESIGN_H,
              opacity: effectiveBgOpacity,
              transform: [{ scale: camZoom }],
            }}
          >
            <ThemedSceneArtwork
              kind={scene.motionKind}
              act={sceneAct}
              breathe={breathe}
              theme={t}
            />
          </Animated.View>
        </View>
      </View>

      {/* ── Top Bar Bersih ──────────────────────────────────────────── */}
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
        <Animated.View style={[styles.stageInner, { opacity: stageOpacity }]}>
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
        </Animated.View>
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
                onPress={() => {
                  if (i !== sceneIndex) zoomFadeToScene(i, true);
                }}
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
