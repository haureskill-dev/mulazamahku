import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, G, Line, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

interface MotionItem {
  arabic?: string;
  text?: string;
  source?: string;
}

interface MotionScene {
  id: string;
  tag: string;
  bgColor: string;
  durationMs: number;
  headline: string;
  items: MotionItem[];
  isOpening?: boolean;
  isFinal?: boolean;
}

/**
 * Palet Motion Graphic — selaras dengan logo asli Mulazamahku:
 *   • Biru Safir Logo  : #00518A (diperhalus menjadi canvas slate-sapphire tenang)
 *   • Abu-abu Lingkaran: #E6E6E6 (ring halus & geometri latar)
 *   • Putih Bersih     : #F4F7FA (teks utama tajam & lembut)
 *   • Champagne Muted  : #D8BF84 (aksen hangat ala editorial Pinterest)
 */
const SCENES: MotionScene[] = [
  {
    id: "opening",
    tag: "MUHASABAH PENUNTUT ILMU",
    bgColor: "#123047",
    durationMs: 6500,
    isOpening: true,
    headline:
      "Pernahkah merasa lelah berjalan sendiri dalam menuntut ilmu, bingung harus mulai dari mana, atau mudah terputus di tengah jalan?",
    items: [
      {
        arabic: "إنما العلم يأتى ولم يأتي",
        source: "ابن عباس رضي الله عنهما",
      },
      {
        arabic: "العلم لا يعادله شيء لمن صحت نيته",
        source: "الإمام أحمد رحمه الله",
      },
    ],
  },
  {
    id: "keteguhan",
    tag: "RAHASIA KETEGUHAN · MULAZAMAH",
    bgColor: "#1B3C54",
    durationMs: 7500,
    headline:
      "Mengapa para ulama kokoh di atas ilmu? Karena mereka menetap lama bersama guru yang membimbing dari ilmu dasar hingga puncak.",
    items: [
      {
        arabic: "وصحبة أستاذ • وطول زمان\nوملازمة أستاذ • وطول زمان",
        source: "ديوان الشافعي",
      },
      {
        arabic: "من ثبت نبت",
        text: "Barang siapa yang menetap, maka dia akan tumbuh.",
      },
      {
        arabic: "الذي يربي الناس بصغار العلم قبل كباره",
        source: "الإمام البخاري رحمه الله",
      },
    ],
  },
  {
    id: "tiga-jengkal",
    tag: "TIGA JENGKAL ILMU & KESABARAN",
    bgColor: "#213B4E",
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
    bgColor: "#1C3446",
    durationMs: 7000,
    headline:
      "Bagaimana menjaga adab kepada sang guru, menjauhi fanatisme buta, serta tetap istiqomah meraih ilmu semampu kita?",
    items: [
      {
        text: "Adab seorang penuntut ilmu dalam menyikapi kesalahan sang muallim.",
      },
      {
        text: "Jangan seperti orang yang fanatik (taassub) karena ini dilarang dalam agama kita.",
      },
      {
        arabic: "ما لا يدرك كله لا يدرك جله",
      },
    ],
  },
  {
    id: "waktu",
    tag: "KEBERKAHAN WAKTU & USIA",
    bgColor: "#17323F",
    durationMs: 6500,
    headline:
      "Merasa waktu selalu sempit di tengah kesibukan? Ingatlah siapa Pemilik waktu dan mohonlah keberkahan usia kepada-Nya.",
    items: [
      {
        arabic: "خير الناس من طال عمره وحسن عمله",
      },
      {
        text: "Allah Azza wa Jalla adalah pemilik waktu, Allah yang akan atur untuk kita. Mohonlah kepada Allah keberkahan waktu dan usia.",
      },
    ],
  },
  {
    id: "solusi",
    tag: "SOLUSI & SAHABAT SATU VISI",
    bgColor: "#122B3E",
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

// Partikel halus latar belakang untuk nuansa motion graphic tenang
const PARTICLES = [
  { left: "10%", size: 4, duration: 9500, delay: 0, drift: 18 },
  { left: "24%", size: 3, duration: 12000, delay: 1800, drift: -14 },
  { left: "42%", size: 5, duration: 11000, delay: 3200, drift: 22 },
  { left: "63%", size: 3.5, duration: 13500, delay: 900, drift: -18 },
  { left: "78%", size: 4, duration: 10500, delay: 2400, drift: 16 },
  { left: "89%", size: 3, duration: 14000, delay: 400, drift: -12 },
];

interface Props {
  onEnter: () => void;
}

export function CinematicLandingPage({ onEnter }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const isCompact = screenW < 420;

  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const scene = SCENES[sceneIndex];

  // Animasi latar belakang & ambient motion graphic
  const bgAnim = useRef(new Animated.Value(0)).current;
  const spinSlow = useRef(new Animated.Value(0)).current;
  const spinReverse = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const particleAnims = useRef(PARTICLES.map(() => new Animated.Value(0))).current;

  // Animasi koreografi tiap scene (kinetic typography)
  const progressAnim = useRef(new Animated.Value(0)).current;
  const headerFade = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(18)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const headlineFade = useRef(new Animated.Value(0)).current;
  const headlineY = useRef(new Animated.Value(20)).current;
  const itemFades = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const itemYs = useRef([0, 1, 2].map(() => new Animated.Value(24))).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaScale = useRef(new Animated.Value(0.95)).current;

  // Mulai animasi ambient berulang (lingkaran geometri & partikel)
  useEffect(() => {
    const spinA = Animated.loop(
      Animated.timing(spinSlow, {
        toValue: 1,
        duration: 42000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    const spinB = Animated.loop(
      Animated.timing(spinReverse, {
        toValue: 1,
        duration: 58000,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    const pLoops = particleAnims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(PARTICLES[i].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: PARTICLES[i].duration,
            easing: Easing.linear,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: false,
          }),
        ])
      )
    );

    spinA.start();
    spinB.start();
    breathe.start();
    pLoops.forEach((l) => l.start());

    return () => {
      spinA.stop();
      spinB.stop();
      breathe.stop();
      pLoops.forEach((l) => l.stop());
    };
  }, []);

  // Transisi warna latar saat scene berganti
  useEffect(() => {
    Animated.timing(bgAnim, {
      toValue: sceneIndex,
      duration: 950,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [sceneIndex]);

  // Koreografi masuk tiap scene (kinetic entrance)
  useEffect(() => {
    headerFade.setValue(0);
    headerY.setValue(18);
    lineScale.setValue(0);
    headlineFade.setValue(0);
    headlineY.setValue(20);
    ctaFade.setValue(0);
    ctaScale.setValue(0.95);
    itemFades.forEach((a) => a.setValue(0));
    itemYs.forEach((a) => a.setValue(24));

    const anims: Animated.CompositeAnimation[] = [
      Animated.parallel([
        Animated.timing(headerFade, {
          toValue: 1,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(headerY, {
          toValue: 0,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(lineScale, {
        toValue: 1,
        duration: 520,
        delay: 140,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.parallel([
        Animated.timing(headlineFade, {
          toValue: 1,
          duration: 680,
          delay: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(headlineY, {
          toValue: 0,
          duration: 680,
          delay: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ];

    scene.items.forEach((_, i) => {
      const delay = 480 + i * 240;
      anims.push(
        Animated.parallel([
          Animated.timing(itemFades[i], {
            toValue: 1,
            duration: 660,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(itemYs[i], {
            toValue: 0,
            duration: 660,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
        ])
      );
    });

    if (scene.isFinal) {
      anims.push(
        Animated.parallel([
          Animated.timing(ctaFade, {
            toValue: 1,
            duration: 650,
            delay: 750,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.spring(ctaScale, {
            toValue: 1,
            friction: 7,
            tension: 45,
            delay: 750,
            useNativeDriver: false,
          }),
        ])
      );
    }

    const combo = Animated.parallel(anims);
    combo.start();
    return () => combo.stop();
  }, [sceneIndex]);

  // Auto-advance progress timeline (berhenti tenang di scene terakhir)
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
      if (finished) {
        setSceneIndex((prev) => (prev < SCENES.length - 1 ? prev + 1 : prev));
      }
    });

    return () => timer.stop();
  }, [sceneIndex, isPlaying, scene.durationMs, scene.isFinal]);

  const goNext = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex < SCENES.length - 1) {
      setSceneIndex(sceneIndex + 1);
    }
  }, [sceneIndex]);

  const goPrev = useCallback(() => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    if (sceneIndex > 0) {
      setSceneIndex(sceneIndex - 1);
    }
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

  const bgInterpolated = bgAnim.interpolate({
    inputRange: SCENES.map((_, i) => i),
    outputRange: SCENES.map((s) => s.bgColor),
  });

  const rotateSlow = spinSlow.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const rotateRev = spinReverse.interpolate({
    inputRange: [0, 1],
    outputRange: ["360deg", "0deg"],
  });
  const breatheScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.04],
  });
  const breatheOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.42],
  });

  const orbitSize = Math.min(screenW * 1.15, screenH * 0.72, 560);

  return (
    <Animated.View style={[styles.root, { backgroundColor: bgInterpolated }]}>
      {/* ── Ambient Motion Graphic Geometry Layer ─────────────────────── */}
      <View pointerEvents="none" style={styles.ambientLayer}>
        <Animated.View
          style={[
            styles.orbitWrap,
            {
              width: orbitSize,
              height: orbitSize,
              transform: [{ rotate: rotateSlow }, { scale: breatheScale }],
              opacity: breatheOpacity,
            },
          ]}
        >
          <Svg width={orbitSize} height={orbitSize} viewBox="0 0 400 400">
            {/* Lingkaran luar biru safir lembut (senada #00518A) */}
            <Circle
              cx="200"
              cy="200"
              r="188"
              stroke="#5A96C4"
              strokeWidth="1.2"
              strokeDasharray="10 14"
              fill="none"
            />
            {/* Lingkaran dalam abu-abu halus (menghormati ring abu-abu #E6E6E6 di logo asli) */}
            <Circle
              cx="200"
              cy="200"
              r="164"
              stroke="#E6E6E6"
              strokeWidth="1.4"
              strokeOpacity="0.48"
              fill="none"
            />
            {/* Bintang geometri Islami 8 sudut lembut */}
            <G opacity="0.26">
              <Rect
                x="110"
                y="110"
                width="180"
                height="180"
                stroke="#D8BF84"
                strokeWidth="1"
                fill="none"
              />
              <Rect
                x="110"
                y="110"
                width="180"
                height="180"
                stroke="#D8BF84"
                strokeWidth="1"
                fill="none"
                transform="rotate(45 200 200)"
              />
            </G>
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.orbitWrap,
            {
              width: orbitSize * 0.72,
              height: orbitSize * 0.72,
              transform: [{ rotate: rotateRev }],
              opacity: 0.25,
            },
          ]}
        >
          <Svg width={orbitSize * 0.72} height={orbitSize * 0.72} viewBox="0 0 300 300">
            <Circle
              cx="150"
              cy="150"
              r="138"
              stroke="#E6E6E6"
              strokeWidth="1"
              strokeDasharray="3 16"
              fill="none"
            />
            <Line x1="150" y1="6" x2="150" y2="20" stroke="#D8BF84" strokeWidth="1.5" />
            <Line x1="150" y1="280" x2="150" y2="294" stroke="#D8BF84" strokeWidth="1.5" />
            <Line x1="6" y1="150" x2="20" y2="150" stroke="#D8BF84" strokeWidth="1.5" />
            <Line x1="280" y1="150" x2="294" y2="150" stroke="#D8BF84" strokeWidth="1.5" />
          </Svg>
        </Animated.View>

        {/* Partikel cahaya lembut mengambang ke atas */}
        {PARTICLES.map((p, i) => {
          const translateY = particleAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [screenH * 0.85, -screenH * 0.1],
          });
          const translateX = particleAnims[i].interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, p.drift, 0],
          });
          const pOpacity = particleAnims[i].interpolate({
            inputRange: [0, 0.2, 0.8, 1],
            outputRange: [0, 0.42, 0.35, 0],
          });
          return (
            <Animated.View
              key={i}
              style={{
                position: "absolute",
                left: p.left as any,
                top: 0,
                width: p.size,
                height: p.size,
                borderRadius: p.size / 2,
                backgroundColor: i % 2 === 0 ? "#E6E6E6" : "#D8BF84",
                opacity: pOpacity,
                transform: [{ translateY }, { translateX }],
              }}
            />
          );
        })}
      </View>

      {/* ── Story Progress Bars + Minimal Top Bar ─────────────────────── */}
      <View
        style={[
          styles.topChrome,
          { paddingTop: insets.top + (Platform.OS === "web" ? 14 : 10) },
        ]}
      >
        <View style={styles.progressRow}>
          {SCENES.map((s, i) => {
            const widthInterpolated =
              i < sceneIndex
                ? "100%"
                : i === sceneIndex
                ? progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0%", "100%"],
                  })
                : "0%";

            return (
              <Pressable
                key={s.id}
                onPress={() => setSceneIndex(i)}
                style={styles.progressTrack}
                hitSlop={{ top: 8, bottom: 8 }}
              >
                <Animated.View
                  style={[styles.progressFill, { width: widthInterpolated }]}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.topActionRow}>
          <View style={styles.topBrandPill}>
            <Text style={styles.topBrandText}>MULAZAMAHKU</Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {!scene.isFinal && (
              <Pressable
                onPress={() => setIsPlaying((p) => !p)}
                accessibilityLabel={isPlaying ? "Jeda animasi" : "Putar animasi"}
                style={({ pressed }) => [
                  styles.iconPill,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Feather
                  name={isPlaying ? "pause" : "play"}
                  size={13}
                  color="#E6E6E6"
                />
              </Pressable>
            )}
            <Pressable
              onPress={handleEnter}
              style={({ pressed }) => [
                styles.enterPill,
                { opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.enterPillText}>Masuk</Text>
              <Feather name="arrow-right" size={13} color="#0E2235" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* ── Panggung Motion Graphic Utama ─────────────────────────────── */}
      <View
        style={[
          styles.stage,
          {
            paddingTop: insets.top + 68,
            paddingBottom: insets.bottom + 76,
          },
        ]}
      >
        <View style={styles.stageInner}>
          {/* Opening Identity dengan Logo Asli + Ring Abu-abu Halus */}
          {scene.isOpening && (
            <Animated.View
              style={[
                styles.openingBrand,
                {
                  opacity: headerFade,
                  transform: [{ translateY: headerY }],
                },
              ]}
            >
              <View style={styles.logoOrbitalFrame}>
                <Image
                  source={require("@/assets/images/logo.png")}
                  style={styles.logoImg}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.openingTitle}>Mulazamahku</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={[
                  styles.openingSub,
                  { fontSize: isCompact ? 11.2 : 13.5 },
                ]}
              >
                {"Bersama Ustadzah Rubeya Litiloly, S.Kom. حفظها\u00A0الله"}
              </Text>
            </Animated.View>
          )}

          {/* Label Tema (tanpa nomor) + Garis Animasi */}
          <Animated.View
            style={[
              styles.tagSection,
              { opacity: headerFade, transform: [{ translateY: headerY }] },
            ]}
          >
            <Text style={styles.tagText}>{scene.tag}</Text>
            <Animated.View
              style={[
                styles.animatedHairline,
                { transform: [{ scaleX: lineScale }] },
              ]}
            />
          </Animated.View>

          {/* Headline Kinetic Typography */}
          <Animated.Text
            style={[
              styles.headline,
              {
                fontSize: isCompact ? 17.5 : 21,
                lineHeight: isCompact ? 27 : 31,
                opacity: headlineFade,
                transform: [{ translateY: headlineY }],
              },
            ]}
          >
            {scene.headline}
          </Animated.Text>

          {/* Kutipan Mutiara Ilmu — Bersih, Mengalir, Tanpa Garis Kuning Sisi Kiri */}
          <View style={styles.itemsStack}>
            {scene.items.map((item, idx) => (
              <Animated.View
                key={`${scene.id}-${idx}`}
                style={[
                  styles.motionQuoteCard,
                  {
                    opacity: itemFades[idx],
                    transform: [{ translateY: itemYs[idx] }],
                  },
                ]}
              >
                {item.arabic && (
                  <Text
                    style={[
                      styles.quoteArabic,
                      {
                        fontSize: isCompact ? 18.5 : 22,
                        lineHeight: isCompact ? 32 : 38,
                      },
                    ]}
                  >
                    {item.arabic}
                  </Text>
                )}
                {item.text && (
                  <Text
                    style={[
                      styles.quoteText,
                      item.arabic ? { marginTop: 8 } : null,
                      { fontSize: isCompact ? 13.5 : 15 },
                    ]}
                  >
                    {item.text}
                  </Text>
                )}
                {item.source && (
                  <Text style={styles.quoteSource}>— {item.source}</Text>
                )}
              </Animated.View>
            ))}
          </View>

          {/* Finale CTA */}
          {scene.isFinal && (
            <Animated.View
              style={[
                styles.finaleCtaWrap,
                {
                  opacity: ctaFade,
                  transform: [{ scale: ctaScale }],
                },
              ]}
            >
              <Pressable
                onPress={handleEnter}
                style={({ pressed }) => [
                  styles.finalePrimaryBtn,
                  { opacity: pressed ? 0.9 : 1 },
                ]}
              >
                <Text style={styles.finalePrimaryText}>
                  Insyaallah Siap Membersamai Guru dalam Menuntut Ilmu
                </Text>
                <Feather name="arrow-right" size={18} color="#0E2235" />
              </Pressable>

              <View style={styles.finaleSecondaryRow}>
                <Pressable onPress={handleEnter} style={styles.finaleTextBtn}>
                  <Text style={styles.finaleGhostText}>
                    Masuk ke Aplikasi Mulazamahku
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          )}
        </View>
      </View>

      {/* ── Navigasi Bawah Minimal (Tanpa Teks "Lanjutkan perjalanan") ── */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 14) + 8 },
        ]}
      >
        <Pressable
          onPress={goPrev}
          disabled={sceneIndex === 0}
          style={({ pressed }) => [
            styles.navCircleBtn,
            { opacity: sceneIndex === 0 ? 0.28 : pressed ? 0.7 : 0.9 },
          ]}
          accessibilityLabel="Adegan sebelumnya"
        >
          <Feather name="chevron-left" size={18} color="#E6E6E6" />
        </Pressable>

        <View style={styles.dotsRow}>
          {SCENES.map((s, i) => {
            const active = i === sceneIndex;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSceneIndex(i)}
                hitSlop={8}
                style={[
                  styles.dot,
                  {
                    width: active ? 22 : 6,
                    backgroundColor: active
                      ? "#D8BF84"
                      : "rgba(230,230,230,0.34)",
                  },
                ]}
              />
            );
          })}
        </View>

        {scene.isFinal ? (
          <Pressable
            onPress={handleReplay}
            style={({ pressed }) => [
              styles.navCircleBtn,
              { opacity: pressed ? 0.7 : 0.92 },
            ]}
            accessibilityLabel="Putar ulang"
          >
            <Feather name="rotate-ccw" size={15} color="#D8BF84" />
          </Pressable>
        ) : (
          <Pressable
            onPress={goNext}
            style={({ pressed }) => [
              styles.navCircleBtn,
              { opacity: pressed ? 0.7 : 0.92 },
            ]}
            accessibilityLabel="Adegan berikutnya"
          >
            <Feather name="chevron-right" size={18} color="#E6E6E6" />
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
  },
  ambientLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  orbitWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  topChrome: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 18,
  },
  progressRow: {
    flexDirection: "row",
    gap: 5,
    marginBottom: 12,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(230,230,230,0.2)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: "#D8BF84",
  },
  topActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topBrandPill: {
    backgroundColor: "rgba(230,230,230,0.09)",
    borderWidth: 1,
    borderColor: "rgba(230,230,230,0.22)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  topBrandText: {
    fontSize: 10.5,
    fontFamily: "Inter_700Bold",
    color: "#E6E6E6",
    letterSpacing: 1.5,
  },
  iconPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(230,230,230,0.12)",
    borderWidth: 1,
    borderColor: "rgba(230,230,230,0.22)",
  },
  enterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#D8BF84",
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
  },
  enterPillText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: "#0E2235",
  },
  stage: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  stageInner: {
    width: "100%",
    maxWidth: 620,
    alignItems: "center",
  },
  openingBrand: {
    alignItems: "center",
    width: "100%",
    marginBottom: 18,
  },
  logoOrbitalFrame: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    // Tanpa border tebal luar agar ring biru #00518A + abu-abu halus #E6E6E6 asli logo terlihat jernih
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
    overflow: "hidden",
  },
  logoImg: {
    width: "100%",
    height: "100%",
  },
  openingTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: "#F4F7FA",
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  openingSub: {
    fontFamily: "Inter_500Medium",
    color: "#D8BF84",
    textAlign: "center",
    width: "100%",
    paddingHorizontal: 4,
  },
  tagSection: {
    alignItems: "center",
    marginBottom: 14,
  },
  tagText: {
    fontSize: 10.5,
    fontFamily: "Inter_700Bold",
    color: "#E6E6E6",
    opacity: 0.85,
    letterSpacing: 1.8,
    textAlign: "center",
    marginBottom: 8,
  },
  animatedHairline: {
    width: 54,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: "#D8BF84",
  },
  headline: {
    fontFamily: "Inter_600SemiBold",
    color: "#F4F7FA",
    textAlign: "center",
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  itemsStack: {
    width: "100%",
    gap: 12,
  },
  motionQuoteCard: {
    width: "100%",
    backgroundColor: "rgba(230,230,230,0.065)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(230,230,230,0.14)",
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  quoteArabic: {
    fontFamily: "Inter_600SemiBold",
    color: "#FFFDF7",
    textAlign: "center",
  },
  quoteText: {
    fontFamily: "Inter_400Regular",
    color: "#DDE6EE",
    textAlign: "center",
    lineHeight: 22,
  },
  quoteSource: {
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
    color: "#D8BF84",
    textAlign: "center",
    marginTop: 8,
  },
  finaleCtaWrap: {
    width: "100%",
    alignItems: "center",
    marginTop: 22,
    gap: 8,
  },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#D8BF84",
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  finalePrimaryText: {
    fontSize: 13.5,
    fontFamily: "Inter_700Bold",
    color: "#0E2235",
    textAlign: "center",
    flexShrink: 1,
  },
  finaleSecondaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  finaleTextBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  finaleGhostText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#E6E6E6",
    textDecorationLine: "underline",
  },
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
    backgroundColor: "rgba(230,230,230,0.09)",
    borderWidth: 1,
    borderColor: "rgba(230,230,230,0.18)",
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
});
