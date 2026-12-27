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
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { setThemeMode } from "@/services/themeStore";

type IllustrationKind =
  | "ink-scroll"
  | "kitab-qalam"
  | "tiered-books"
  | "rihal-adab"
  | "hourglass-notes"
  | "journey-companion";

interface MotionItem {
  arabic?: string;
  text?: string;
  source?: string;
}

interface MotionScene {
  id: string;
  tag: string;
  stepLabel: string;
  illustration: IllustrationKind;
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
    stepLabel: "Langkah 1 · Niat & Awal Langkah",
    illustration: "ink-scroll",
    durationMs: 7000,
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
    stepLabel: "Langkah 2 · Menetap Mencatat Ilmu",
    illustration: "kitab-qalam",
    durationMs: 8000,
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
    stepLabel: "Langkah 3 · Bertahap dari Dasar ke Puncak",
    illustration: "tiered-books",
    durationMs: 8500,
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
    stepLabel: "Langkah 4 · Adab di Hadapan Guru",
    illustration: "rihal-adab",
    durationMs: 7500,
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
    stepLabel: "Langkah 5 · Sabar & Keberkahan Waktu",
    illustration: "hourglass-notes",
    durationMs: 7000,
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
    stepLabel: "Langkah 6 · Terarah Bersama Guru & Sahabat",
    illustration: "journey-companion",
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
 * Palet Lembut (Tenang, Teduh, Tidak "Jreng") — selaras 4 referensi Pinterest:
 *   • Mode Terang : Soft Vanilla (#FCFBF7 / #F5F0E9), tinta Deep Navy (#0C2948),
 *     Slate Ocean (#325675), Soft Steel (#7793AB), dan Antique Gold lembut (#C99A47 / #E0C58F)
 *   • Mode Gelap  : Midnight Navy teduh (#0B1623 / #112236), teks Swan Wing Ivory (#F5F0E9),
 *     garis ilustrasi Champagne Gold lembut (#DFC082) & Soft Steel (#8FA9C0)
 */
const THEMES = {
  light: {
    bg: "#FCFBF7",
    washA: "rgba(119,147,171,0.10)",
    washB: "rgba(224,197,143,0.16)",
    frameBorder: "rgba(12,41,72,0.07)",
    bgStroke: "rgba(50,86,117,0.11)",
    bgGoldStroke: "rgba(201,154,71,0.18)",
    pathInactive: "rgba(50,86,117,0.15)",
    pathActive: "#C99A47",
    nodeInactive: "#D6DEE6",
    nodeActive: "#0C2948",
    nodeRing: "rgba(201,154,71,0.38)",
    illustPrimary: "#1B365D",
    illustSecondary: "#7793AB",
    illustGold: "#C99A47",
    illustFill: "rgba(224,197,143,0.20)",
    illustCardBg: "rgba(245,240,233,0.75)",
    title: "#0C2948",
    ink: "#152638",
    muted: "#4A6075",
    accent: "#A87D32",
    hairline: "rgba(201,154,71,0.65)",
    card: "rgba(255,255,255,0.88)",
    cardBorder: "rgba(12,41,72,0.09)",
    chip: "rgba(247,244,236,0.92)",
    chipBorder: "rgba(12,41,72,0.11)",
    chipIcon: "#1B365D",
    primaryBg: "#0C2948",
    primaryText: "#F5F0E9",
    track: "rgba(12,41,72,0.11)",
    fill: "#0C2948",
    dotInactive: "rgba(12,41,72,0.18)",
  },
  dark: {
    bg: "#0B1623",
    washA: "rgba(60,80,125,0.14)",
    washB: "rgba(230,193,122,0.07)",
    frameBorder: "rgba(245,240,233,0.06)",
    bgStroke: "rgba(119,147,171,0.12)",
    bgGoldStroke: "rgba(230,193,122,0.16)",
    pathInactive: "rgba(119,147,171,0.20)",
    pathActive: "#DFC082",
    nodeInactive: "#243B55",
    nodeActive: "#DFC082",
    nodeRing: "rgba(230,193,122,0.32)",
    illustPrimary: "#D7E3EE",
    illustSecondary: "#7793AB",
    illustGold: "#DFC082",
    illustFill: "rgba(230,193,122,0.14)",
    illustCardBg: "rgba(17,34,54,0.72)",
    title: "#F5F0E9",
    ink: "#EDE7DC",
    muted: "#B6C6D6",
    accent: "#DFC082",
    hairline: "rgba(223,192,130,0.60)",
    card: "rgba(16,31,49,0.84)",
    cardBorder: "rgba(119,147,171,0.18)",
    chip: "rgba(17,34,54,0.86)",
    chipBorder: "rgba(119,147,171,0.22)",
    chipIcon: "#DFC082",
    primaryBg: "#DFC082",
    primaryText: "#0D1B2A",
    track: "rgba(245,240,233,0.14)",
    fill: "#DFC082",
    dotInactive: "rgba(245,240,233,0.22)",
  },
};

type Theme = typeof THEMES.light;

const USE_NATIVE = Platform.OS !== "web";

/* ──────────────────────────────────────────────────────────────────────────
 * ScholarlyIllustration — Ilustrasi vektor lembut (buku/kitab, botol tinta,
 * pena kaligrafi/qalam, jenjang buku dasar→lanjut, rihal guru, jam pasir,
 * & jalan menuntut ilmu) dengan gerakan tenang seperti menulis & bernapas.
 * ────────────────────────────────────────────────────────────────────────── */
const ScholarlyIllustration = memo(function ScholarlyIllustration({
  kind,
  theme,
}: {
  kind: IllustrationKind;
  theme: Theme;
}) {
  const sway = useRef(new Animated.Value(0)).current;
  const floatY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: 1,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 3800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    const swayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, {
          toValue: 1,
          duration: 2900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(sway, {
          toValue: 0,
          duration: 2900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    floatLoop.start();
    swayLoop.start();
    return () => {
      floatLoop.stop();
      swayLoop.stop();
    };
  }, []);

  const translateY = floatY.interpolate({
    inputRange: [0, 1],
    outputRange: [2, -3],
  });
  const penX = sway.interpolate({
    inputRange: [0, 1],
    outputRange: [-4, 5],
  });
  const penRotate = sway.interpolate({
    inputRange: [0, 1],
    outputRange: ["-3deg", "4deg"],
  });

  const p = theme.illustPrimary;
  const s = theme.illustSecondary;
  const g = theme.illustGold;
  const f = theme.illustFill;

  return (
    <Animated.View
      style={[
        styles.illustWrap,
        {
          backgroundColor: theme.illustCardBg,
          borderColor: theme.cardBorder,
          transform: [{ translateY }],
        },
      ]}
    >
      {/* Lapisan statis vektor kitab / tinta / jalan */}
      <Svg width={132} height={68} viewBox="0 0 132 68">
        {kind === "ink-scroll" && (
          <G>
            {/* Lembaran catatan / perkamen terbuka */}
            <Path
              d="M 24 48 C 36 45, 52 45, 64 49 C 76 45, 92 45, 104 48"
              stroke={p}
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 28 43 C 39 40, 52 40, 64 44 C 76 40, 89 40, 100 43"
              stroke={s}
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Botol tinta klasik (mahbarah) di kiri */}
            <Path
              d="M 24 34 L 32 34 L 34 39 L 35 48 C 35 50, 33 51, 28 51 C 23 51, 21 50, 21 48 L 22 39 Z"
              fill={f}
              stroke={p}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <Line x1="23" y1="31" x2="33" y2="31" stroke={g} strokeWidth="1.6" strokeLinecap="round" />
            {/* Jejak garis tinta emas halus */}
            <Path
              d="M 44 37 Q 56 34, 68 37 T 92 36"
              stroke={g}
              strokeWidth="1.4"
              strokeDasharray="2 3"
              strokeLinecap="round"
              fill="none"
            />
          </G>
        )}

        {kind === "kitab-qalam" && (
          <G>
            {/* Kitab terbuka lebar dari samping-atas */}
            <Path
              d="M 20 22 C 35 18, 52 20, 66 26 C 80 20, 97 18, 112 22 L 112 50 C 97 46, 80 48, 66 54 C 52 48, 35 46, 20 50 Z"
              fill={f}
              stroke={p}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Lipatan tengah kitab */}
            <Line x1="66" y1="26" x2="66" y2="54" stroke={p} strokeWidth="1.3" />
            {/* Baris-baris tulisan di halaman kanan & kiri */}
            <Line x1="29" y1="29" x2="56" y2="31" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="29" y1="35" x2="56" y2="37" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="29" y1="41" x2="50" y2="43" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="76" y1="31" x2="103" y2="29" stroke={g} strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="76" y1="37" x2="103" y2="35" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="76" y1="43" x2="96" y2="41" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            {/* Pita pembatas kitab */}
            <Path d="M 66 54 L 63 62 L 66 60 L 69 62 Z" fill={g} />
          </G>
        )}

        {kind === "tiered-books" && (
          <G>
            {/* Tiga jenjang tumpukan kitab: Dasar (kiri) -> Menengah (tengah) -> Lanjut (kanan) */}
            {/* Jenjang 1: Ilmu Dasar */}
            <Rect x="16" y="42" width="28" height="10" rx="2.5" fill={f} stroke={p} strokeWidth="1.4" />
            <Line x1="20" y1="47" x2="40" y2="47" stroke={s} strokeWidth="1" />

            {/* Jenjang 2: Menengah */}
            <Rect x="52" y="34" width="28" height="9" rx="2.5" fill="none" stroke={p} strokeWidth="1.4" />
            <Rect x="52" y="43" width="28" height="9" rx="2.5" fill={f} stroke={p} strokeWidth="1.4" />
            <Line x1="56" y1="38.5" x2="76" y2="38.5" stroke={s} strokeWidth="1" />

            {/* Jenjang 3: Tingkat Lanjut */}
            <Rect x="88" y="25" width="28" height="9" rx="2.5" fill={f} stroke={g} strokeWidth="1.5" />
            <Rect x="88" y="34" width="28" height="9" rx="2.5" fill="none" stroke={p} strokeWidth="1.4" />
            <Rect x="88" y="43" width="28" height="9" rx="2.5" fill="none" stroke={p} strokeWidth="1.4" />

            {/* Garis lengkung perjalanan menanjak perlahan */}
            <Path
              d="M 30 37 Q 48 25, 66 29 Q 84 16, 102 19"
              stroke={g}
              strokeWidth="1.4"
              strokeDasharray="2.5 3"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx="30" cy="37" r="2.3" fill={s} />
            <Circle cx="66" cy="29" r="2.5" fill={p} />
            <Circle cx="102" cy="19" r="3" fill={g} />
          </G>
        )}

        {kind === "rihal-adab" && (
          <G>
            {/* Lengkung mihrab / majelis ilmu yang teduh */}
            <Path
              d="M 34 54 L 34 28 C 34 15, 50 9, 66 9 C 82 9, 98 15, 98 28 L 98 54"
              stroke={s}
              strokeOpacity="0.45"
              strokeWidth="1.2"
              fill="none"
            />
            {/* Rihal (meja lipat kayu penyangga kitab) */}
            <Path d="M 42 54 L 86 34 M 90 54 L 46 34" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
            {/* Kitab terbuka di atas rihal */}
            <Path
              d="M 40 31 L 66 38 L 92 31 L 88 24 L 66 31 L 44 24 Z"
              fill={f}
              stroke={g}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <Line x1="30" y1="56" x2="102" y2="56" stroke={s} strokeWidth="1.1" strokeLinecap="round" />
          </G>
        )}

        {kind === "hourglass-notes" && (
          <G>
            {/* Jam pasir kesabaran & keberkahan waktu */}
            <Line x1="34" y1="15" x2="54" y2="15" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
            <Line x1="34" y1="53" x2="54" y2="53" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
            <Path
              d="M 37 15 C 37 26, 44 31, 44 34 C 44 37, 37 42, 37 53 L 51 53 C 51 42, 44 37, 44 34 C 44 31, 51 26, 51 15 Z"
              fill={f}
              stroke={p}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Butiran waktu mengalir perlahan */}
            <Line x1="44" y1="33" x2="44" y2="47" stroke={g} strokeWidth="1.3" strokeDasharray="1.5 2.5" />
            <Path d="M 39 51 Q 44 46, 49 51 Z" fill={g} />

            {/* Buku catatan harian mulazamah di sampingnya */}
            <Rect x="68" y="20" width="38" height="32" rx="4" fill="none" stroke={p} strokeWidth="1.4" />
            <Line x1="75" y1="20" x2="75" y2="52" stroke={s} strokeWidth="1.1" />
            <Line x1="81" y1="28" x2="99" y2="28" stroke={g} strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="81" y1="35" x2="99" y2="35" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            <Line x1="81" y1="42" x2="93" y2="42" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          </G>
        )}

        {kind === "journey-companion" && (
          <G>
            {/* Jalan panjang menuntut ilmu menuju kitab yang mekar */}
            <Path
              d="M 16 54 C 34 52, 42 40, 58 40 C 74 40, 80 28, 98 26"
              stroke={g}
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 22 58 C 38 56, 46 45, 62 45 C 78 45, 84 33, 102 31"
              stroke={s}
              strokeWidth="1.1"
              strokeDasharray="2 3"
              strokeLinecap="round"
              fill="none"
            />
            {/* Titik-titik sahabat sevisi berjalan beriringan */}
            <Circle cx="34" cy="49" r="2.2" fill={s} />
            <Circle cx="58" cy="40" r="2.5" fill={p} />
            {/* Kitab & tunas ilmu di tujuan */}
            <Path
              d="M 88 22 C 95 19, 101 21, 105 24 C 109 21, 115 19, 122 22 L 122 36 C 115 33, 109 35, 105 38 C 101 35, 95 33, 88 36 Z"
              fill={f}
              stroke={p}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <Line x1="105" y1="24" x2="105" y2="38" stroke={p} strokeWidth="1.2" />
            {/* Tunas tumbuh (من ثبت نبت) */}
            <Path d="M 105 22 L 105 12" stroke={g} strokeWidth="1.4" strokeLinecap="round" />
            <Path d="M 105 16 C 100 15, 99 11, 103 11 C 105 11, 105 14, 105 16 Z" fill={g} />
            <Path d="M 105 14 C 110 13, 111 9, 107 9 C 105 9, 105 12, 105 14 Z" fill={g} />
          </G>
        )}
      </Svg>

      {/* Pena kaligrafi (qalam) vektor yang bergerak menulis perlahan pada adegan 1 & 2 */}
      {(kind === "ink-scroll" || kind === "kitab-qalam") && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.floatingPen,
            {
              transform: [{ translateX: penX }, { rotate: penRotate }],
            },
          ]}
        >
          <Svg width={44} height={44} viewBox="0 0 44 44">
            {/* Batang pena bambu/kaligrafi (qalam) & mata pena tinta emas */}
            <Path
              d="M 33 7 L 37 11 L 17 31 L 10 34 L 13 27 Z"
              fill={f}
              stroke={p}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <Path d="M 10 34 L 14.5 29.5" stroke={g} strokeWidth="1.6" strokeLinecap="round" />
            <Circle cx="9.5" cy="34.5" r="1.4" fill={g} />
          </Svg>
        </Animated.View>
      )}
    </Animated.View>
  );
});

/* ──────────────────────────────────────────────────────────────────────────
 * BackgroundManuscript — Latar vektor sangat halus: bingkai halaman kitab,
 * siluet pena & lembaran tipis di sudut, serta jalur 6 tonggak perjalanan
 * menuntut ilmu di bagian bawah yang menyala bertahap dari dasar → lanjut.
 * ────────────────────────────────────────────────────────────────────────── */
const BackgroundManuscript = memo(function BackgroundManuscript({
  width,
  height,
  sceneIndex,
  theme,
  bottomOffset,
}: {
  width: number;
  height: number;
  sceneIndex: number;
  theme: Theme;
  bottomOffset: number;
}) {
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const driftX = drift.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] });
  const driftY = drift.interpolate({ inputRange: [0, 1], outputRange: [10, -10] });

  const pathW = Math.min(width - 36, 560);
  // 6 koordinat tonggak menanjak perlahan dari kiri-bawah (dasar) ke kanan-atas (lanjut)
  const nodes = [
    { x: 34, y: 42 },
    { x: 112, y: 36 },
    { x: 190, y: 30 },
    { x: 268, y: 24 },
    { x: 346, y: 18 },
    { x: 424, y: 12 },
  ];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Sapuan cat air (watercolor wash) sangat lembut */}
      <Animated.View
        style={{
          position: "absolute",
          width: width * 0.85,
          height: width * 0.85,
          borderRadius: width * 0.43,
          top: -width * 0.32,
          right: -width * 0.25,
          backgroundColor: theme.washB,
          transform: [{ translateX: driftX }, { translateY: driftY }],
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          width: width * 0.8,
          height: width * 0.8,
          borderRadius: width * 0.4,
          bottom: -width * 0.28,
          left: -width * 0.26,
          backgroundColor: theme.washA,
          transform: [{ translateY: driftX }],
        }}
      />

      {/* Bingkai garis tipis ala halaman manuskrip / kitab klasik */}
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

      {/* Siluet watermark kitab & pena sangat halus di latar sudut */}
      <View style={{ position: "absolute", top: height * 0.14, right: -18, opacity: 0.9 }}>
        <Svg width={150} height={150} viewBox="0 0 150 150">
          <Path
            d="M 22 92 C 46 84, 68 88, 86 98 C 104 88, 124 84, 142 92"
            stroke={theme.bgStroke}
            strokeWidth="1.3"
            fill="none"
          />
          <Path
            d="M 28 84 C 50 76, 70 80, 86 90 C 102 80, 120 76, 136 84"
            stroke={theme.bgGoldStroke}
            strokeWidth="1.1"
            fill="none"
          />
          <Path
            d="M 114 28 L 120 34 L 90 68 L 79 74 L 84 62 Z"
            stroke={theme.bgStroke}
            strokeWidth="1.2"
            fill="none"
          />
        </Svg>
      </View>

      {/* Jejak Perjalanan Menuntut Ilmu (6 Tonggak Bertahap Dasar → Lanjut) */}
      <View
        style={{
          position: "absolute",
          bottom: bottomOffset,
          left: (width - pathW) / 2,
          width: pathW,
          height: 54,
          alignItems: "center",
        }}
      >
        <Svg width={pathW} height={54} viewBox="0 0 458 54">
          {/* Jalur penuh (belum dilalui) */}
          <Path
            d="M 34 42 C 66 42, 82 36, 112 36 C 144 36, 160 30, 190 30 C 222 30, 238 24, 268 24 C 300 24, 316 18, 346 18 C 378 18, 394 12, 424 12"
            stroke={theme.pathInactive}
            strokeWidth="1.6"
            strokeDasharray="3 4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Segmen perjalanan yang sudah ditempuh hingga langkah saat ini */}
          {nodes.map((n, idx) => {
            if (idx === 0 || idx > sceneIndex) return null;
            const prev = nodes[idx - 1];
            const midX = (prev.x + n.x) / 2;
            return (
              <Path
                key={`seg-${idx}`}
                d={`M ${prev.x} ${prev.y} C ${midX} ${prev.y}, ${midX} ${n.y}, ${n.x} ${n.y}`}
                stroke={theme.pathActive}
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
            );
          })}

          {/* Titik tonggak 1..6 */}
          {nodes.map((n, idx) => {
            const reached = idx <= sceneIndex;
            const current = idx === sceneIndex;
            return (
              <G key={`node-${idx}`}>
                {current && (
                  <Circle cx={n.x} cy={n.y} r="7.5" fill={theme.nodeRing} />
                )}
                <Circle
                  cx={n.x}
                  cy={n.y}
                  r={current ? "4" : "3"}
                  fill={reached ? theme.nodeActive : theme.nodeInactive}
                />
              </G>
            );
          })}
        </Svg>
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
  const [isPlaying, setIsPlaying] = useState(true);
  const scene = SCENES[sceneIndex];

  const progressAnim = useRef(new Animated.Value(0)).current;
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(12)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const headlineFade = useRef(new Animated.Value(0)).current;
  const headlineY = useRef(new Animated.Value(14)).current;
  const itemFades = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const itemYs = useRef([0, 1, 2].map(() => new Animated.Value(16))).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaY = useRef(new Animated.Value(12)).current;

  // Transisi lembut & tenang setiap berganti langkah (tanpa hentakan cepat)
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
    progressAnim.setValue(0);
    if (!isPlaying || scene.isFinal) {
      if (scene.isFinal) progressAnim.setValue(1);
      return;
    }
    const timer = Animated.timing(progressAnim, {
      toValue: 1,
      duration: scene.durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    timer.start(({ finished }) => {
      if (finished) setSceneIndex((prev) => (prev < SCENES.length - 1 ? prev + 1 : prev));
    });
    return () => timer.stop();
  }, [sceneIndex, isPlaying, scene.durationMs, scene.isFinal]);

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
    setIsPlaying(true);
  };

  const toggleTheme = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setThemeMode(isDark ? "light" : "dark");
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* ── Latar Manuskrip & Jejak Perjalanan Menuntut Ilmu ─────────── */}
      <BackgroundManuscript
        width={screenW}
        height={screenH}
        sceneIndex={sceneIndex}
        theme={t}
        bottomOffset={Math.max(insets.bottom, 14) + 52}
      />

      {/* ── Progress + Top Bar ──────────────────────────────────────── */}
      <View style={[styles.topChrome, { paddingTop: insets.top + (Platform.OS === "web" ? 14 : 10) }]}>
        <View style={styles.progressRow}>
          {SCENES.map((s, i) => {
            const widthInterpolated =
              i < sceneIndex
                ? "100%"
                : i === sceneIndex
                ? progressAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] })
                : "0%";
            return (
              <Pressable
                key={s.id}
                onPress={() => setSceneIndex(i)}
                style={[styles.progressTrack, { backgroundColor: t.track }]}
                hitSlop={{ top: 8, bottom: 8 }}
              >
                <Animated.View style={[styles.progressFill, { width: widthInterpolated, backgroundColor: t.fill }]} />
              </Pressable>
            );
          })}
        </View>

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
            {!scene.isFinal && (
              <Pressable
                onPress={() => setIsPlaying((p) => !p)}
                accessibilityLabel={isPlaying ? "Jeda animasi" : "Putar animasi"}
                style={({ pressed }) => [
                  styles.iconPill,
                  { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Feather name={isPlaying ? "pause" : "play"} size={13} color={t.chipIcon} />
              </Pressable>
            )}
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

      {/* ── Panggung Utama ──────────────────────────────────────────── */}
      <ScrollView
        style={{ flex: 1, zIndex: 10 }}
        contentContainerStyle={[
          styles.stage,
          { paddingTop: insets.top + 74, paddingBottom: Math.max(insets.bottom, 14) + 98 },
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

          {/* Ilustrasi Vektor Kitab, Pena Tinta, & Perjalanan Menuntut Ilmu */}
          <Animated.View style={{ opacity: headerFade, transform: [{ translateY: headerY }], alignItems: "center" }}>
            <ScholarlyIllustration kind={scene.illustration} theme={t} />
          </Animated.View>

          <Animated.View style={[styles.tagSection, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>
            <Text style={[styles.stepCaption, { color: t.accent }]}>{scene.stepLabel}</Text>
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

      {/* ── Navigasi Bawah ──────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
        <Pressable
          onPress={goPrev}
          disabled={sceneIndex === 0}
          style={({ pressed }) => [
            styles.navCircleBtn,
            { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: sceneIndex === 0 ? 0.35 : pressed ? 0.7 : 1 },
          ]}
          accessibilityLabel="Langkah sebelumnya"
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
          accessibilityLabel={scene.isFinal ? "Putar ulang" : "Langkah berikutnya"}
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
  illustWrap: {
    width: 140,
    height: 72,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  floatingPen: {
    position: "absolute",
    right: 20,
    top: 2,
  },
  topChrome: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20, paddingHorizontal: 18 },
  progressRow: { flexDirection: "row", gap: 5, marginBottom: 12 },
  progressTrack: { flex: 1, height: 2.5, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 2 },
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
  openingBrand: { alignItems: "center", width: "100%", marginBottom: 12 },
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
  stepCaption: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 3,
    letterSpacing: 0.3,
    textAlign: "center",
  },
  tagText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1.6, textAlign: "center", marginBottom: 8 },
  animatedHairline: { width: 48, height: 1.5, borderRadius: 1 },
  headline: {
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginBottom: 16,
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
  finaleCtaWrap: { width: "100%", alignItems: "center", marginTop: 18, gap: 6 },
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
