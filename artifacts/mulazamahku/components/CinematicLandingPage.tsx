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
    durationMs: 7500,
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
    durationMs: 8500,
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
    durationMs: 9000,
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
    durationMs: 8000,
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
    durationMs: 7500,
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
 * Palet Lembut (Tenang, Teduh, Tidak "Jreng") — selaras 4 referensi Pinterest:
 *   • Mode Terang : Soft Vanilla (#FCFBF7 / #F5F0E9), tinta Deep Navy (#0C2948),
 *     Slate Ocean (#325675), Soft Steel (#7793AB), dan Antique Gold lembut (#C99A47 / #E0C58F)
 *   • Mode Gelap  : Midnight Navy teduh (#0B1623 / #112236), teks Swan Wing Ivory (#F5F0E9),
 *     garis vektor Champagne Gold lembut (#DFC082) & Soft Steel (#8FA9C0)
 */
const THEMES = {
  light: {
    bg: "#FCFBF7",
    washA: "rgba(119,147,171,0.09)",
    washB: "rgba(224,197,143,0.15)",
    frameBorder: "rgba(12,41,72,0.06)",
    vecPrimary: "rgba(27,54,93,0.19)",
    vecSecondary: "rgba(119,147,171,0.24)",
    vecGold: "rgba(201,154,71,0.28)",
    vecFillGold: "rgba(224,197,143,0.13)",
    vecFillBlue: "rgba(119,147,171,0.09)",
    title: "#0C2948",
    ink: "#152638",
    muted: "#4A6075",
    accent: "#A87D32",
    hairline: "rgba(201,154,71,0.65)",
    card: "rgba(255,255,255,0.85)",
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
    vecPrimary: "rgba(170,196,220,0.20)",
    vecSecondary: "rgba(119,147,171,0.18)",
    vecGold: "rgba(230,193,122,0.25)",
    vecFillGold: "rgba(230,193,122,0.08)",
    vecFillBlue: "rgba(60,80,125,0.14)",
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

/* ──────────────────────────────────────────────────────────────────────────
 * BackgroundStudyVectors — Latar belakang ilustrasi vektor lembut bertema
 * kitab & alat menuntut ilmu (kitab terbuka berpita, pena kaligrafi/qalam &
 * botol tinta mahbarah, tumpukan jilid kitab bertahap, meja rihal penyangga
 * kitab, serta buku catatan & alat tulis) yang mengambang tenang.
 * ────────────────────────────────────────────────────────────────────────── */
const BackgroundStudyVectors = memo(function BackgroundStudyVectors({
  width,
  height,
  theme,
  topOffset,
  bottomOffset,
}: {
  width: number;
  height: number;
  theme: Theme;
  topOffset: number;
  bottomOffset: number;
}) {
  const floatA = useRef(new Animated.Value(0)).current;
  const floatB = useRef(new Animated.Value(0)).current;
  const penSway = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(floatA, {
          toValue: 1,
          duration: 7200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(floatA, {
          toValue: 0,
          duration: 7200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(floatB, {
          toValue: 1,
          duration: 8600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(floatB, {
          toValue: 0,
          duration: 8600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );
    const loopPen = Animated.loop(
      Animated.sequence([
        Animated.timing(penSway, {
          toValue: 1,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(penSway, {
          toValue: 0,
          duration: 4600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );

    loopA.start();
    loopB.start();
    loopPen.start();
    return () => {
      loopA.stop();
      loopB.stop();
      loopPen.stop();
    };
  }, []);

  const ySlow = floatA.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] });
  const rotBook = floatA.interpolate({ inputRange: [0, 1], outputRange: ["-7deg", "-4deg"] });
  const yReverse = floatB.interpolate({ inputRange: [0, 1], outputRange: [6, -6] });
  const rotNote = floatB.interpolate({ inputRange: [0, 1], outputRange: ["5deg", "8deg"] });
  const penTilt = penSway.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "3deg"] });
  const penShift = penSway.interpolate({ inputRange: [0, 1], outputRange: [-3, 4] });

  const isWide = width >= 640;
  const cornerScale = isWide ? 1.15 : 0.94;

  const p = theme.vecPrimary;
  const s = theme.vecSecondary;
  const g = theme.vecGold;
  const fg = theme.vecFillGold;
  const fb = theme.vecFillBlue;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Sapuan cat air (watercolor wash) lembut di sudut */}
      <Animated.View
        style={{
          position: "absolute",
          width: width * 0.85,
          height: width * 0.85,
          borderRadius: width * 0.43,
          top: -width * 0.32,
          right: -width * 0.24,
          backgroundColor: theme.washB,
          transform: [{ translateY: ySlow }],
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
          transform: [{ translateY: yReverse }],
        }}
      />

      {/* Bingkai garis tipis halaman manuskrip */}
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

      {/* 1. Kiri Atas: Vektor Kitab Terbuka & Pita Pembatas */}
      <Animated.View
        style={{
          position: "absolute",
          top: topOffset + 34,
          left: isWide ? 24 : -10,
          transform: [{ translateY: ySlow }, { rotate: rotBook }, { scale: cornerScale }],
        }}
      >
        <Svg width={156} height={116} viewBox="0 0 156 116">
          {/* Sampul bawah kitab */}
          <Path
            d="M 16 28 C 38 22, 58 25, 78 34 C 98 25, 118 22, 140 28 L 140 82 C 118 76, 98 79, 78 88 C 58 79, 38 76, 16 82 Z"
            fill={fg}
            stroke={p}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Lembar halaman dalam */}
          <Path
            d="M 21 24 C 41 18, 60 21, 78 30 C 96 21, 115 18, 135 24 L 135 77 C 115 71, 96 74, 78 83 C 60 74, 41 71, 21 77 Z"
            fill={fb}
            stroke={p}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Jilid tengah */}
          <Line x1="78" y1="30" x2="78" y2="88" stroke={p} strokeWidth="1.4" />
          {/* Baris-baris matan kitab */}
          <Line x1="31" y1="35" x2="66" y2="38" stroke={g} strokeWidth="1.3" strokeLinecap="round" />
          <Line x1="31" y1="44" x2="66" y2="47" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="31" y1="53" x2="66" y2="56" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="31" y1="62" x2="56" y2="64" stroke={s} strokeWidth="1.2" strokeLinecap="round" />

          <Line x1="90" y1="38" x2="125" y2="35" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="90" y1="47" x2="125" y2="44" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="90" y1="56" x2="125" y2="53" stroke={g} strokeWidth="1.3" strokeLinecap="round" />
          <Line x1="90" y1="64" x2="115" y2="62" stroke={s} strokeWidth="1.2" strokeLinecap="round" />

          {/* Pita pembatas kitab */}
          <Path
            d="M 78 86 C 77 95, 73 101, 71 107 L 76 104 L 80 109 C 81 101, 80 94, 78 86 Z"
            fill={fg}
            stroke={g}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>

      {/* 2. Kanan Atas: Vektor Botol Tinta (Mahbarah) & Pena Kaligrafi (Qalam) */}
      <Animated.View
        style={{
          position: "absolute",
          top: topOffset + 38,
          right: isWide ? 26 : -8,
          transform: [{ translateY: yReverse }, { scale: cornerScale }],
        }}
      >
        <View style={{ width: 144, height: 126 }}>
          <Svg width={144} height={126} viewBox="0 0 144 126">
            {/* Alas / tatakan botol tinta */}
            <Path d="M 24 104 L 96 104" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
            {/* Botol tinta kaca klasik (mahbarah) */}
            <Rect x="45" y="60" width="22" height="6" rx="2" fill={fg} stroke={g} strokeWidth="1.4" />
            <Path
              d="M 48 66 L 64 66 L 67 74 L 74 86 C 76 90, 75 101, 69 103 L 43 103 C 37 101, 36 90, 38 86 L 45 74 Z"
              fill={fb}
              stroke={p}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Permukaan tinta di dalam botol */}
            <Path
              d="M 40 90 Q 56 87, 72 90 L 70 100 L 42 100 Z"
              fill={fg}
              stroke={g}
              strokeWidth="1.1"
            />
            {/* Goresan tinta halus */}
            <Path
              d="M 80 99 Q 96 94, 112 98"
              stroke={g}
              strokeWidth="1.3"
              strokeDasharray="2.5 3.5"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>

          {/* Pena kaligrafi / qalam bergerak halus seolah siap mencatat */}
          <Animated.View
            style={{
              position: "absolute",
              top: 4,
              right: 12,
              transform: [{ translateX: penShift }, { rotate: penTilt }],
            }}
          >
            <Svg width={96} height={96} viewBox="0 0 96 96">
              {/* Batang pena qalam / fountain pen klasik */}
              <Path
                d="M 74 12 L 83 21 L 37 67 L 23 73 L 29 59 Z"
                fill={fg}
                stroke={p}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Cincin leher pena */}
              <Line x1="33" y1="55" x2="41" y2="63" stroke={g} strokeWidth="1.6" />
              {/* Belahan mata pena (nib) & titik tinta */}
              <Line x1="23" y1="73" x2="33" y2="63" stroke={g} strokeWidth="1.4" strokeLinecap="round" />
              <Circle cx="33" cy="63" r="1.6" fill={g} />
            </Svg>
          </Animated.View>
        </View>
      </Animated.View>

      {/* 3. Tengah Latar: Vektor Rihal (Meja Lipat Kayu Penyangga Kitab) Halus */}
      <Animated.View
        style={{
          position: "absolute",
          top: height * 0.44,
          left: isWide ? 38 : -22,
          opacity: isWide ? 0.85 : 0.55,
          transform: [{ translateY: yReverse }],
        }}
      >
        <Svg width={128} height={94} viewBox="0 0 128 94">
          {/* Kaki silang rihal */}
          <Path d="M 26 78 L 94 46 M 102 78 L 34 46" stroke={p} strokeWidth="1.6" strokeLinecap="round" />
          {/* Kitab terbuka di atas rihal */}
          <Path
            d="M 22 41 L 64 53 L 106 41 L 99 30 L 64 42 L 29 30 Z"
            fill={fg}
            stroke={g}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <Line x1="18" y1="81" x2="110" y2="81" stroke={s} strokeWidth="1.1" strokeLinecap="round" />
        </Svg>
      </Animated.View>

      {/* 4. Kiri Bawah: Vektor Tumpukan Jilid Kitab Bertingkat (Dasar → Lanjut) */}
      <Animated.View
        style={{
          position: "absolute",
          bottom: bottomOffset + 22,
          left: isWide ? 28 : -8,
          transform: [{ translateY: yReverse }, { scale: cornerScale }],
        }}
      >
        <Svg width={152} height={104} viewBox="0 0 152 104">
          {/* Jilid bawah (kitab besar / dasar) */}
          <Rect x="16" y="68" width="112" height="18" rx="4" fill={fb} stroke={p} strokeWidth="1.5" />
          <Line x1="26" y1="68" x2="26" y2="86" stroke={g} strokeWidth="1.5" />
          <Line x1="34" y1="77" x2="118" y2="77" stroke={s} strokeWidth="1.1" />

          {/* Jilid tengah */}
          <Rect x="24" y="49" width="98" height="17" rx="4" fill={fg} stroke={p} strokeWidth="1.5" />
          <Line x1="112" y1="49" x2="112" y2="66" stroke={g} strokeWidth="1.5" />
          <Line x1="32" y1="57.5" x2="104" y2="57.5" stroke={s} strokeWidth="1.1" />

          {/* Jilid atas + pita penanda */}
          <Rect x="32" y="31" width="84" height="16" rx="4" fill={fb} stroke={p} strokeWidth="1.5" />
          <Line x1="42" y1="31" x2="42" y2="47" stroke={g} strokeWidth="1.5" />
          <Path d="M 94 47 L 94 58 L 98 55 L 102 58 L 102 47" fill={fg} stroke={g} strokeWidth="1.2" />
        </Svg>
      </Animated.View>

      {/* 5. Kanan Bawah: Vektor Buku Catatan Faidah & Alat Tulis (Pensil/Pena) */}
      <Animated.View
        style={{
          position: "absolute",
          bottom: bottomOffset + 20,
          right: isWide ? 28 : -10,
          transform: [{ translateY: ySlow }, { rotate: rotNote }, { scale: cornerScale }],
        }}
      >
        <Svg width={148} height={114} viewBox="0 0 148 114">
          {/* Buku catatan terbuka / lembaran faidah */}
          <Rect x="22" y="20" width="76" height="80" rx="6" fill={fb} stroke={p} strokeWidth="1.5" />
          {/* Garis margin & jilid spiral halus */}
          <Line x1="35" y1="20" x2="35" y2="100" stroke={g} strokeWidth="1.2" />
          <Circle cx="28.5" cy="34" r="1.8" fill={s} />
          <Circle cx="28.5" cy="52" r="1.8" fill={s} />
          <Circle cx="28.5" cy="70" r="1.8" fill={s} />
          <Circle cx="28.5" cy="86" r="1.8" fill={s} />
          {/* Baris catatan ilmu */}
          <Line x1="43" y1="34" x2="86" y2="34" stroke={g} strokeWidth="1.4" strokeLinecap="round" />
          <Line x1="43" y1="45" x2="86" y2="45" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="43" y1="56" x2="84" y2="56" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="43" y1="67" x2="78" y2="67" stroke={s} strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="43" y1="78" x2="68" y2="78" stroke={g} strokeWidth="1.2" strokeLinecap="round" />

          {/* Alat tulis (pena ramping) bersandar di sebelah buku catatan */}
          <G>
            <Rect x="110" y="24" width="9" height="62" rx="3" fill={fg} stroke={p} strokeWidth="1.4" />
            {/* Klip saku pena */}
            <Path d="M 119 32 L 123 32 L 123 52" stroke={g} strokeWidth="1.3" strokeLinecap="round" fill="none" />
            {/* Ujung mata pena */}
            <Path d="M 110 86 L 114.5 98 L 119 86 Z" fill={fg} stroke={p} strokeWidth="1.3" strokeLinejoin="round" />
            <Line x1="110" y1="34" x2="119" y2="34" stroke={g} strokeWidth="1.3" />
          </G>
        </Svg>
      </Animated.View>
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

  // Transisi lembut & tenang setiap berganti bagian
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

  // Perpindahan halaman perlahan tanpa bar waktu di bagian atas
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
      {/* ── Latar Vektor Kitab & Alat Menuntut Ilmu ─────────────────── */}
      <BackgroundStudyVectors
        width={screenW}
        height={screenH}
        theme={t}
        topOffset={insets.top + 12}
        bottomOffset={Math.max(insets.bottom, 14) + 38}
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

      {/* ── Panggung Utama ──────────────────────────────────────────── */}
      <ScrollView
        style={{ flex: 1, zIndex: 10 }}
        contentContainerStyle={[
          styles.stage,
          { paddingTop: insets.top + 64, paddingBottom: Math.max(insets.bottom, 14) + 68 },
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

      {/* ── Navigasi Bawah Bersih (Tanpa Jalur Perjalanan di Bawah) ─── */}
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
