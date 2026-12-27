import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
    durationMs: 6500,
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
    durationMs: 7500,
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
    durationMs: 7000,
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
    durationMs: 6500,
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
    durationMs: 9000,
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
 * Palet Motion Graphic — memadukan gerak terowongan cahaya kaleidoskop radial
 * dengan 4 referensi palet Pinterest (Regal Heritage Navy, Ocean/Steel Blue,
 * Antique/Champagne Gold, Quicksand, & Soft Vanilla / Swan Wing):
 *   • Mode Terang : latar Vanilla lembut (#FCFBF7), berkas kapsul cahaya
 *     Deep Navy (#0C2948), Slate Ocean (#325675), Antique Gold (#CDA04F), & Steel Blue (#7793AB)
 *   • Mode Gelap  : latar Midnight Navy (#09131F / #0D1B2A), berkas kapsul cahaya
 *     Champagne Gold (#E6C17A), Soft Steel Blue (#7793AB), Quicksand (#E0C58F), & Ocean Blue (#325675)
 */
const THEMES = {
  light: {
    bg: "#FCFBF7",
    streaks: ["#0C2948", "#325675", "#CDA04F", "#7793AB"],
    streakOpacity: 0.36,
    dots: ["#325675", "#CDA04F", "#7793AB"],
    glow: "rgba(224,197,143,0.22)",
    title: "#0C2948",
    ink: "#0D1B2A",
    muted: "#325675",
    accent: "#B08232",
    hairline: "#CDA04F",
    card: "rgba(255,255,255,0.93)",
    cardBorder: "rgba(12,41,72,0.13)",
    chip: "rgba(245,240,233,0.94)",
    chipBorder: "rgba(12,41,72,0.15)",
    chipIcon: "#0C2948",
    primaryBg: "#0C2948",
    primaryText: "#F5F0E9",
    track: "rgba(12,41,72,0.14)",
    fill: "#0C2948",
    dotInactive: "rgba(12,41,72,0.22)",
  },
  dark: {
    bg: "#09131F",
    streaks: ["#E6C17A", "#7793AB", "#CDA04F", "#3C507D"],
    streakOpacity: 0.88,
    dots: ["#E0C58F", "#7793AB", "#F5EBDD"],
    glow: "rgba(205,160,79,0.13)",
    title: "#F5F0E9",
    ink: "#F5F0E9",
    muted: "#C8D5E2",
    accent: "#E6C17A",
    hairline: "#E6C17A",
    card: "rgba(13,27,42,0.88)",
    cardBorder: "rgba(230,193,122,0.30)",
    chip: "rgba(17,34,54,0.88)",
    chipBorder: "rgba(230,193,122,0.32)",
    chipIcon: "#E6C17A",
    primaryBg: "#E6C17A",
    primaryText: "#0D1B2A",
    track: "rgba(245,240,233,0.18)",
    fill: "#E6C17A",
    dotInactive: "rgba(245,240,233,0.26)",
  },
};

type Theme = typeof THEMES.light;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const USE_NATIVE = Platform.OS !== "web";

/* ──────────────────────────────────────────────────────────────────────────
 * WarpTunnel — terowongan kapsul cahaya kaleidoskop simetris 4-kuadran
 * yang memancar radial dari pusat ke tepi layar (tanpa bentuk bintang).
 * ────────────────────────────────────────────────────────────────────────── */
const WarpTunnel = memo(function WarpTunnel({
  width,
  height,
  theme,
}: {
  width: number;
  height: number;
  theme: Theme;
}) {
  const maxR = Math.sqrt(width * width + height * height) / 2 + 70;

  const streaks = useMemo(() => {
    const rnd = seeded(11);
    const baseCount = width < 500 ? 13 : 19;
    const list: {
      angle: number;
      duration: number;
      delay: number;
      length: number;
      thickness: number;
      colorIdx: number;
      startR: number;
    }[] = [];

    for (let i = 0; i < baseCount; i++) {
      const baseAngle = 8 + (i / baseCount) * 76 + (rnd() - 0.5) * 3;
      const duration = 1750 + rnd() * 1450;
      const delay = (i / baseCount) * 2100 + rnd() * 260;
      const length = 34 + rnd() * 82;
      const thickness = 2.4 + rnd() * 4.2;
      const colorIdx = i % 4;
      const startR = 16 + rnd() * 44;

      const mirrored = [
        baseAngle,
        180 - baseAngle,
        180 + baseAngle,
        360 - baseAngle,
      ];
      for (const angle of mirrored) {
        list.push({ angle, duration, delay, length, thickness, colorIdx, startR });
      }
    }
    return list;
  }, [width]);

  const capsules = useMemo(() => {
    const rnd = seeded(29);
    const baseRings = width < 500 ? 10 : 14;
    const list: {
      angle: number;
      duration: number;
      delay: number;
      size: number;
      colorIdx: number;
    }[] = [];

    for (let i = 0; i < baseRings; i++) {
      const baseAngle = 12 + (i / baseRings) * 70 + (rnd() - 0.5) * 4;
      const duration = 3100 + rnd() * 1800;
      const delay = (i / baseRings) * 3200;
      const size = 3.2 + rnd() * 4.2;
      const colorIdx = i % 3;

      const mirrored = [
        baseAngle,
        180 - baseAngle,
        180 + baseAngle,
        360 - baseAngle,
      ];
      for (const angle of mirrored) {
        list.push({ angle, duration, delay, size, colorIdx });
      }
    }
    return list;
  }, [width]);

  const streakList = useMemo(
    () => streaks.map((s) => ({ ...s, anim: new Animated.Value(0) })),
    [streaks]
  );
  const capsuleList = useMemo(
    () => capsules.map((c) => ({ ...c, anim: new Animated.Value(0) })),
    [capsules]
  );

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const loops: Animated.CompositeAnimation[] = [];

    streakList.forEach((s) => {
      s.anim.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(s.anim, {
            toValue: 1,
            duration: s.duration,
            easing: Easing.in(Easing.quad),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(s.anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: USE_NATIVE,
          }),
        ])
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), s.delay));
    });

    capsuleList.forEach((d) => {
      d.anim.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(d.anim, {
            toValue: 1,
            duration: d.duration,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(d.anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: USE_NATIVE,
          }),
        ])
      );
      loops.push(loop);
      timers.push(setTimeout(() => loop.start(), d.delay));
    });

    return () => {
      timers.forEach((id) => clearTimeout(id));
      loops.forEach((l) => l.stop());
    };
  }, [streakList, capsuleList]);

  const cx = width / 2;
  const cy = height / 2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {capsuleList.map((d, i) => {
        const v = d.anim;
        const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [8, maxR * 0.72] });
        const scaleX = v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 2.2] });
        const scaleY = v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.35] });
        const opacity = v.interpolate({
          inputRange: [0, 0.16, 0.74, 1],
          outputRange: [0, theme.streakOpacity * 0.9, theme.streakOpacity * 0.75, 0],
        });
        return (
          <View
            key={`c${i}`}
            style={[styles.spoke, { left: cx, top: cy, transform: [{ rotate: `${d.angle}deg` }] }]}
          >
            <Animated.View
              style={{
                position: "absolute",
                width: d.size * 2.1,
                height: d.size,
                marginTop: -d.size / 2,
                borderRadius: d.size,
                backgroundColor: theme.dots[d.colorIdx],
                opacity,
                transform: [{ translateX }, { scaleX }, { scaleY }],
              }}
            />
          </View>
        );
      })}

      {streakList.map((s, i) => {
        const v = s.anim;
        const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [s.startR, maxR] });
        const scaleX = v.interpolate({ inputRange: [0, 1], outputRange: [0.16, 2.1] });
        const opacity = v.interpolate({
          inputRange: [0, 0.18, 0.85, 1],
          outputRange: [0, theme.streakOpacity, theme.streakOpacity, 0],
        });
        return (
          <View
            key={`s${i}`}
            style={[styles.spoke, { left: cx, top: cy, transform: [{ rotate: `${s.angle}deg` }] }]}
          >
            <Animated.View
              style={{
                position: "absolute",
                width: s.length,
                height: s.thickness,
                marginTop: -s.thickness / 2,
                borderRadius: s.thickness,
                backgroundColor: theme.streaks[s.colorIdx],
                opacity,
                transform: [{ translateX }, { scaleX }],
              }}
            />
          </View>
        );
      })}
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

  const pulse = useRef(new Animated.Value(0)).current;
  const warpBurst = useRef(new Animated.Value(0)).current;

  const progressAnim = useRef(new Animated.Value(0)).current;
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(18)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const headlineFade = useRef(new Animated.Value(0)).current;
  const headlineScale = useRef(new Animated.Value(0.93)).current;
  const itemFades = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const itemScales = useRef([0, 1, 2].map(() => new Animated.Value(0.92))).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaScale = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(pulse, { toValue: 0, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  useEffect(() => {
    headerFade.setValue(0);
    headerY.setValue(18);
    lineScale.setValue(0);
    headlineFade.setValue(0);
    headlineScale.setValue(0.93);
    ctaFade.setValue(0);
    ctaScale.setValue(0.95);
    itemFades.forEach((a) => a.setValue(0));
    itemScales.forEach((a) => a.setValue(0.92));
    warpBurst.setValue(0);

    const ease = Easing.out(Easing.cubic);
    const anims: Animated.CompositeAnimation[] = [
      Animated.sequence([
        Animated.timing(warpBurst, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(warpBurst, { toValue: 0, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }),
      ]),
      Animated.parallel([
        Animated.timing(headerFade, { toValue: 1, duration: 620, easing: ease, useNativeDriver: USE_NATIVE }),
        Animated.timing(headerY, { toValue: 0, duration: 620, easing: ease, useNativeDriver: USE_NATIVE }),
      ]),
      Animated.timing(lineScale, { toValue: 1, duration: 520, delay: 140, easing: Easing.out(Easing.exp), useNativeDriver: USE_NATIVE }),
      Animated.parallel([
        Animated.timing(headlineFade, { toValue: 1, duration: 700, delay: 200, easing: ease, useNativeDriver: USE_NATIVE }),
        Animated.timing(headlineScale, { toValue: 1, duration: 800, delay: 200, easing: ease, useNativeDriver: USE_NATIVE }),
      ]),
    ];

    scene.items.forEach((_, i) => {
      const delay = 460 + i * 230;
      anims.push(
        Animated.parallel([
          Animated.timing(itemFades[i], { toValue: 1, duration: 650, delay, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.timing(itemScales[i], { toValue: 1, duration: 750, delay, easing: ease, useNativeDriver: USE_NATIVE }),
        ])
      );
    });

    if (scene.isFinal) {
      anims.push(
        Animated.parallel([
          Animated.timing(ctaFade, { toValue: 1, duration: 650, delay: 750, easing: ease, useNativeDriver: USE_NATIVE }),
          Animated.spring(ctaScale, { toValue: 1, friction: 7, tension: 45, delay: 750, useNativeDriver: USE_NATIVE }),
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
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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

  const glowSize = Math.min(screenW, screenH) * 0.72;
  const glowScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.12] });
  const tunnelScale = warpBurst.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* ── Motion graphic: terowongan cahaya kaleidoskop ───────────── */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [{ scale: tunnelScale }] }]}
      >
        <Animated.View
          style={{
            position: "absolute",
            left: screenW / 2 - glowSize / 2,
            top: screenH / 2 - glowSize / 2,
            width: glowSize,
            height: glowSize,
            borderRadius: glowSize / 2,
            backgroundColor: t.glow,
            transform: [{ scale: glowScale }],
          }}
        />
        <WarpTunnel width={screenW} height={screenH} theme={t} />
      </Animated.View>

      {/* ── Progress + top bar ──────────────────────────────────────── */}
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

      {/* ── Panggung utama ──────────────────────────────────────────── */}
      <ScrollView
        style={{ flex: 1, zIndex: 10 }}
        contentContainerStyle={[
          styles.stage,
          { paddingTop: insets.top + 74, paddingBottom: Math.max(insets.bottom, 14) + 72 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stageInner}>
          {scene.isOpening && (
            <Animated.View style={[styles.openingBrand, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>
              <View style={[styles.logoFrame, isDark && { shadowColor: "#E6C17A", shadowOpacity: 0.35 }]}>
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
          )}

          <Animated.View style={[styles.tagSection, { opacity: headerFade, transform: [{ translateY: headerY }] }]}>
            <View style={[styles.tagChip, { backgroundColor: t.chip, borderColor: t.chipBorder }]}>
              <Text style={[styles.tagText, { color: t.muted }]}>{scene.tag}</Text>
            </View>
            <Animated.View
              style={[styles.animatedHairline, { backgroundColor: t.hairline, transform: [{ scaleX: lineScale }] }]}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.headlineCard,
              {
                backgroundColor: t.card,
                borderColor: t.cardBorder,
                opacity: headlineFade,
                transform: [{ scale: headlineScale }],
              },
            ]}
          >
            <Text
              style={[
                styles.headline,
                { color: t.ink, fontSize: isCompact ? 17 : 20.5, lineHeight: isCompact ? 26 : 30 },
              ]}
            >
              {scene.headline}
            </Text>
          </Animated.View>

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
                    transform: [{ scale: itemScales[idx] }],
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
                      item.arabic ? { marginTop: 8 } : null,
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
            <Animated.View style={[styles.finaleCtaWrap, { opacity: ctaFade, transform: [{ scale: ctaScale }] }]}>
              <Pressable
                onPress={handleEnter}
                style={({ pressed }) => [
                  styles.finalePrimaryBtn,
                  { backgroundColor: t.primaryBg, shadowColor: t.primaryBg, opacity: pressed ? 0.9 : 1 },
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

      {/* ── Navigasi bawah ──────────────────────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
        <Pressable
          onPress={goPrev}
          disabled={sceneIndex === 0}
          style={({ pressed }) => [
            styles.navCircleBtn,
            { backgroundColor: t.chip, borderColor: t.chipBorder, opacity: sceneIndex === 0 ? 0.35 : pressed ? 0.7 : 1 },
          ]}
          accessibilityLabel="Adegan sebelumnya"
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
          accessibilityLabel={scene.isFinal ? "Putar ulang" : "Adegan berikutnya"}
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
  spoke: { position: "absolute", width: 0, height: 0 },
  topChrome: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 20, paddingHorizontal: 18 },
  progressRow: { flexDirection: "row", gap: 5, marginBottom: 12 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, overflow: "hidden" },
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
  stageInner: { width: "100%", maxWidth: 620, alignItems: "center" },
  openingBrand: { alignItems: "center", width: "100%", marginBottom: 16 },
  logoFrame: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: "#0C2948",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 6,
    overflow: "hidden",
  },
  logoImg: { width: "100%", height: "100%" },
  openingTitle: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: 0.4, marginBottom: 2 },
  openingSub: { fontFamily: "Inter_500Medium", textAlign: "center", width: "100%", paddingHorizontal: 4 },
  tagSection: { alignItems: "center", marginBottom: 12 },
  tagChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 8 },
  tagText: { fontSize: 10.5, fontFamily: "Inter_700Bold", letterSpacing: 1.6, textAlign: "center" },
  animatedHairline: { width: 54, height: 1.5, borderRadius: 1 },
  headlineCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  headline: { fontFamily: "Inter_600SemiBold", textAlign: "center" },
  itemsStack: { width: "100%", gap: 12 },
  motionQuoteCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  quoteArabic: { fontFamily: "Inter_600SemiBold", textAlign: "center" },
  quoteText: { fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  quoteSource: { fontSize: 12.5, fontFamily: "Inter_500Medium", textAlign: "center", marginTop: 8 },
  finaleCtaWrap: { width: "100%", alignItems: "center", marginTop: 20, gap: 6 },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 5,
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
