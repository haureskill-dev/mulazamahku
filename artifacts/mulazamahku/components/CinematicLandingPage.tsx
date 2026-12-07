import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Animated,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

interface ChapterQuote {
  arabic?: string;
  text?: string;
  source?: string;
}

interface Chapter {
  id: string;
  tag: string;
  question: string;
  bgColor: string;
  items: ChapterQuote[];
  isFinal?: boolean;
}

/**
 * Palet harmonis senada bernuansa malam yang tenang & elegan (semua gelap dengan
 * kontras tinggi > 11:1 terhadap teks putih/krem), sehingga pergeseran warna latar
 * saat scroll selalu lembut, mengalir, dan 100% mudah dibaca di setiap titik scroll.
 */
const CHAPTERS: Chapter[] = [
  {
    id: "muhasabah",
    tag: "MUHASABAH PENUNTUT ILMU",
    bgColor: "#0B1426", // Deep Midnight Navy
    question:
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
    bgColor: "#14223D", // Royal Mulazamah Navy
    question:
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
    bgColor: "#0F2536", // Deep Ocean Slate
    question:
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
    bgColor: "#19233E", // Twilight Indigo
    question:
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
    bgColor: "#112730", // Deep Emerald-Slate Night
    question:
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
    bgColor: "#0B1426", // Deep Midnight Navy
    question:
      "Kini Anda tidak berjalan sendirian. Mulazamahku hadir membersamai jadwal kajian, catatan materi guru, kitab rujukan, dan mudzakarah bersama sahabat satu visi.",
    isFinal: true,
    items: [
      {
        arabic: "من ثبت نبت",
        text: "Tidak hanya sendiri, tetapi terarah bersama guru dan ditemani sahabat satu visi dalam perjalanan menuntut ilmu.",
      },
    ],
  },
];

interface Props {
  onEnter: () => void;
}

export function CinematicLandingPage({ onEnter }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [sectionYs, setSectionYs] = useState<Record<number, number>>({});

  const isCompact = screenW < 420;
  const fallbackStep = Math.max(screenH * 0.65, 440);

  // Gunakan posisi Y aktual tiap bagian (dengan jaminan strictly increasing) agar transisi warna presisi
  const inputRange = useMemo(() => {
    const raw = CHAPTERS.map((_, i) =>
      typeof sectionYs[i] === "number" ? sectionYs[i] : i * fallbackStep
    );
    const mono: number[] = [0];
    for (let i = 1; i < raw.length; i++) {
      mono.push(Math.max(raw[i], mono[i - 1] + 40));
    }
    return mono;
  }, [sectionYs, fallbackStep]);

  const bgColorRange = useMemo(() => CHAPTERS.map((c) => c.bgColor), []);

  const animatedBg = scrollY.interpolate({
    inputRange,
    outputRange: bgColorRange,
    extrapolate: "clamp",
  });

  const handleEnter = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onEnter();
  };

  return (
    <Animated.View style={[styles.root, { backgroundColor: animatedBg }]}>
      {/* Floating Minimal Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + (Platform.OS === "web" ? 14 : 10) },
        ]}
      >
        <View style={styles.topBrandPill}>
          <Text style={styles.topBrandText}>MULAZAMAHKU</Text>
        </View>
        <Pressable
          onPress={handleEnter}
          style={({ pressed }) => [styles.skipPill, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.skipPillText}>Masuk</Text>
          <Feather name="arrow-right" size={14} color="#0E1A30" />
        </Pressable>
      </View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom + 56 }}
      >
        {CHAPTERS.map((ch, idx) => (
          <View
            key={ch.id}
            onLayout={(e) => {
              const y = Math.round(e.nativeEvent.layout.y);
              setSectionYs((prev) => (prev[idx] === y ? prev : { ...prev, [idx]: y }));
            }}
            style={[
              styles.chapterSection,
              {
                paddingTop: idx === 0 ? insets.top + 88 : 52,
                paddingBottom: ch.isFinal ? 48 : 52,
              },
            ]}
          >
            <View style={styles.chapterInner}>
              {/* Opening Brand Identity hanya di bagian pembuka */}
              {idx === 0 && (
                <View style={styles.openingBrand}>
                  <View style={styles.logoFrame}>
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
                  <View style={styles.openingHairline} />
                </View>
              )}

              {/* Label Tema (tanpa nomor) */}
              <View style={styles.chapterTagRow}>
                <View style={styles.tagLine} />
                <Text style={styles.chapterTag}>{ch.tag}</Text>
                <View style={styles.tagLine} />
              </View>

              {/* Narasi / Pertanyaan Mengalir */}
              <Text
                style={[
                  styles.chapterQuestion,
                  { fontSize: isCompact ? 18 : 21, lineHeight: isCompact ? 28 : 32 },
                ]}
              >
                {ch.question}
              </Text>

              {/* Kutipan & Mutiara Ilmu (tanpa garis kuning kiri, bersih & mengalir) */}
              <View style={styles.quotesStack}>
                {ch.items.map((item, qIdx) => (
                  <View key={qIdx} style={styles.quoteBlock}>
                    {item.arabic && (
                      <Text
                        style={[
                          styles.quoteArabic,
                          { fontSize: isCompact ? 19.5 : 22, lineHeight: isCompact ? 34 : 38 },
                        ]}
                      >
                        {item.arabic}
                      </Text>
                    )}
                    {item.text && (
                      <Text
                        style={[
                          styles.quoteText,
                          item.arabic ? { marginTop: 10 } : null,
                        ]}
                      >
                        {item.text}
                      </Text>
                    )}
                    {item.source && (
                      <Text style={styles.quoteSource}>— {item.source}</Text>
                    )}
                  </View>
                ))}
              </View>

              {/* CTA hanya di bagian akhir */}
              {ch.isFinal && (
                <View style={styles.finaleCtaWrap}>
                  <Pressable
                    onPress={handleEnter}
                    style={({ pressed }) => [
                      styles.finalePrimaryBtn,
                      {
                        opacity: pressed ? 0.9 : 1,
                        transform: [{ scale: pressed ? 0.985 : 1 }],
                      },
                    ]}
                  >
                    <Text style={styles.finalePrimaryText}>
                      Insyaallah Siap Membersamai Guru dalam Menuntut Ilmu
                    </Text>
                    <Feather name="arrow-right" size={18} color="#0E1A30" />
                  </Pressable>

                  <Pressable
                    onPress={handleEnter}
                    style={({ pressed }) => [
                      styles.finaleGhostBtn,
                      { opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Text style={styles.finaleGhostText}>Masuk ke Aplikasi Mulazamahku</Text>
                  </Pressable>

                  <Text style={styles.finaleCopyright}>© Mulazamahku 1447 H</Text>
                </View>
              )}
            </View>
          </View>
        ))}
      </Animated.ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  topBrandPill: {
    backgroundColor: "rgba(11,20,38,0.72)",
    borderWidth: 1,
    borderColor: "rgba(232,199,102,0.35)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  topBrandText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#F5E6A3",
    letterSpacing: 1.4,
  },
  skipPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E8C766",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  skipPillText: {
    fontSize: 12.5,
    fontFamily: "Inter_700Bold",
    color: "#0E1A30",
  },
  chapterSection: {
    width: "100%",
    paddingHorizontal: 22,
    alignItems: "center",
  },
  chapterInner: {
    width: "100%",
    maxWidth: 620,
    alignItems: "center",
  },
  openingBrand: {
    alignItems: "center",
    width: "100%",
    marginBottom: 34,
  },
  logoFrame: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "rgba(255,255,255,0.96)",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  logoImg: {
    width: "100%",
    height: "100%",
  },
  openingTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  openingSub: {
    fontFamily: "Inter_500Medium",
    color: "#F3D98B",
    textAlign: "center",
    width: "100%",
    paddingHorizontal: 4,
  },
  openingHairline: {
    width: 48,
    height: 1.5,
    backgroundColor: "rgba(232,199,102,0.4)",
    marginTop: 20,
  },
  chapterTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    marginBottom: 18,
  },
  tagLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(232,199,102,0.28)",
  },
  chapterTag: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#E8C766",
    letterSpacing: 1.5,
    textAlign: "center",
  },
  chapterQuestion: {
    fontFamily: "Inter_600SemiBold",
    color: "#F8FAFC",
    textAlign: "center",
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  quotesStack: {
    width: "100%",
    gap: 14,
  },
  quoteBlock: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.055)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.11)",
    paddingVertical: 20,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  quoteArabic: {
    fontFamily: "Inter_600SemiBold",
    color: "#FFFDF5",
    textAlign: "center",
  },
  quoteText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#E2E8F0",
    textAlign: "center",
    lineHeight: 24,
  },
  quoteSource: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#E8C766",
    textAlign: "center",
    marginTop: 10,
  },
  finaleCtaWrap: {
    width: "100%",
    alignItems: "center",
    marginTop: 34,
    gap: 12,
  },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#E8C766",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    shadowColor: "#E8C766",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  finalePrimaryText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#0E1A30",
    textAlign: "center",
    flexShrink: 1,
  },
  finaleGhostBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  finaleGhostText: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.85)",
    textDecorationLine: "underline",
  },
  finaleCopyright: {
    fontSize: 11.5,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.45)",
    marginTop: 12,
  },
});
