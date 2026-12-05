import React, { useRef } from "react";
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
  num: string;
  tag: string;
  question: string;
  tone: "dark" | "light";
  bgColor: string;
  items: ChapterQuote[];
  isFinal?: boolean;
}

const CHAPTERS: Chapter[] = [
  {
    num: "01",
    tag: "MUHASABAH PENUNTUT ILMU",
    tone: "dark",
    bgColor: "#0D162B",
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
    num: "02",
    tag: "RAHASIA KETEGUHAN · MULAZAMAH",
    tone: "light",
    bgColor: "#F5EFE2",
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
    num: "03",
    tag: "TIGA JENGKAL ILMU & KESABARAN",
    tone: "dark",
    bgColor: "#162444",
    question:
      "Di jengkal manakah hati kita berada hari ini? Semakin dalam ilmu seorang penuntut ilmu, semakin lapang tawadhunya.",
    items: [
      {
        arabic:
          "العلم على ثلاثة أشبار؛ من دخل في شبر الأول تكبر، ومن دخل في شبر الثاني تواضع، ومن دخل في شبر الثالث يعلم أنه لا يعلم",
        source: "الشيخ بكر بن زيد رحمه الله",
      },
      {
        text: "Jangan tergesa-gesa dan cepat bosan, ikhlash, sabar, tempuh cara yang benar, dan istiqomah dalam menuntut ilmu.",
      },
    ],
  },
  {
    num: "04",
    tag: "ADAB & KELAPANGAN HATI",
    tone: "light",
    bgColor: "#EEF2F7",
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
    num: "05",
    tag: "KEBERKAHAN WAKTU & USIA",
    tone: "dark",
    bgColor: "#121D36",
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
    num: "06",
    tag: "SOLUSI & SAHABAT SATU VISI",
    tone: "dark",
    bgColor: "#0B1325",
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
  const { height: screenH } = useWindowDimensions();
  const scrollY = useRef(new Animated.Value(0)).current;

  // Tinggi tiap bab proporsional agar pergantian warna latar sinkron mulus saat discroll
  const sectionMinHeight = Math.max(screenH * 0.84, 560);
  const inputRange = CHAPTERS.map((_, i) => i * sectionMinHeight);
  const bgColorRange = CHAPTERS.map((c) => c.bgColor);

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
          style={({ pressed }) => [styles.skipPill, { opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={styles.skipPillText}>Masuk</Text>
          <Feather name="arrow-right" size={14} color="#1A2744" />
        </Pressable>
      </View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
      >
        {CHAPTERS.map((ch, idx) => {
          const isDarkTone = ch.tone === "dark";
          const primaryText = isDarkTone ? "#FFFFFF" : "#162444";
          const secondaryText = isDarkTone ? "rgba(255,255,255,0.86)" : "#2C3B5E";
          const goldColor = isDarkTone ? "#E8C766" : "#9E7812";
          const cardBg = isDarkTone ? "rgba(255,255,255,0.06)" : "rgba(26,39,68,0.045)";
          const cardBorder = isDarkTone ? "rgba(201,162,39,0.34)" : "rgba(26,39,68,0.14)";
          const dividerColor = isDarkTone ? "rgba(201,162,39,0.38)" : "rgba(158,120,18,0.35)";

          return (
            <View
              key={ch.num}
              style={[
                styles.chapterSection,
                {
                  minHeight: sectionMinHeight,
                  paddingTop: idx === 0 ? insets.top + 82 : 64,
                },
              ]}
            >
              <View style={styles.chapterInner}>
                {/* Opening Brand Identity hanya di Bab 1 */}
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
                    <Text style={styles.openingSub}>
                      Bersama Ustadzah Rubeya Litiloly, S.Kom. حفظها الله
                    </Text>
                    <View style={styles.openingHairline} />
                  </View>
                )}

                {/* Nomor Bab & Tag */}
                <View style={styles.chapterTagRow}>
                  <View style={[styles.tagLine, { backgroundColor: dividerColor }]} />
                  <Text style={[styles.chapterTag, { color: goldColor }]}>
                    {ch.num} · {ch.tag}
                  </Text>
                  <View style={[styles.tagLine, { backgroundColor: dividerColor }]} />
                </View>

                {/* Narasi / Pertanyaan Relevan */}
                <Text style={[styles.chapterQuestion, { color: primaryText }]}>
                  {ch.question}
                </Text>

                {/* Kutipan & Mutiara Ilmu */}
                <View style={{ width: "100%", gap: 16 }}>
                  {ch.items.map((item, qIdx) => (
                    <View
                      key={qIdx}
                      style={[
                        styles.quoteBlock,
                        {
                          backgroundColor: cardBg,
                          borderColor: cardBorder,
                          borderLeftColor: goldColor,
                        },
                      ]}
                    >
                      {item.arabic && (
                        <Text
                          style={[
                            styles.quoteArabic,
                            { color: isDarkTone ? "#FFFBF0" : "#14203B" },
                          ]}
                        >
                          {item.arabic}
                        </Text>
                      )}
                      {item.text && (
                        <Text style={[styles.quoteText, { color: secondaryText }]}>
                          {item.text}
                        </Text>
                      )}
                      {item.source && (
                        <Text style={[styles.quoteSource, { color: goldColor }]}>
                          — {item.source}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>

                {/* Petunjuk gulir lembut di bab 1-5, CTA kuat di bab terakhir */}
                {!ch.isFinal ? (
                  <View style={styles.scrollCueWrap}>
                    <Text style={[styles.scrollCueText, { color: goldColor }]}>
                      {idx === 0 ? "Gulir ke bawah untuk melanjutkan" : "Lanjutkan perjalanan"}
                    </Text>
                    <Feather name="chevron-down" size={18} color={goldColor} />
                  </View>
                ) : (
                  <View style={styles.finaleCtaWrap}>
                    <Pressable
                      onPress={handleEnter}
                      style={({ pressed }) => [
                        styles.finalePrimaryBtn,
                        { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
                      ]}
                    >
                      <Text style={styles.finalePrimaryText}>
                        Insyaallah Siap Membersamai Guru dalam Menuntut Ilmu
                      </Text>
                      <Feather name="arrow-right" size={18} color="#14203B" />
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
          );
        })}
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
    backgroundColor: "rgba(13,22,43,0.65)",
    borderWidth: 1,
    borderColor: "rgba(201,162,39,0.4)",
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
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  skipPillText: {
    fontSize: 12.5,
    fontFamily: "Inter_700Bold",
    color: "#14203B",
  },
  chapterSection: {
    width: "100%",
    paddingHorizontal: 24,
    paddingBottom: 56,
    justifyContent: "center",
    alignItems: "center",
  },
  chapterInner: {
    width: "100%",
    maxWidth: 640,
    alignItems: "center",
  },
  openingBrand: {
    alignItems: "center",
    marginBottom: 32,
  },
  logoFrame: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(255,255,255,0.95)",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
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
    marginBottom: 2,
  },
  openingSub: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#E8C766",
    textAlign: "center",
  },
  openingHairline: {
    width: 56,
    height: 1.5,
    backgroundColor: "rgba(232,199,102,0.45)",
    marginTop: 18,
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
  },
  chapterTag: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.4,
    textAlign: "center",
  },
  chapterQuestion: {
    fontSize: 19,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 29,
    textAlign: "center",
    marginBottom: 26,
    paddingHorizontal: 4,
  },
  quoteBlock: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 10,
  },
  quoteArabic: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    lineHeight: 44,
    textAlign: "center",
  },
  quoteText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 24,
    textAlign: "center",
  },
  quoteSource: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginTop: 2,
  },
  scrollCueWrap: {
    alignItems: "center",
    marginTop: 34,
    gap: 4,
    opacity: 0.8,
  },
  scrollCueText: {
    fontSize: 11.5,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.4,
  },
  finaleCtaWrap: {
    width: "100%",
    marginTop: 30,
    gap: 12,
    alignItems: "center",
  },
  finalePrimaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#E8C766",
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 28,
    shadowColor: "#E8C766",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  finalePrimaryText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: "#14203B",
    textAlign: "center",
    lineHeight: 21,
  },
  finaleGhostBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  finaleGhostText: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.8)",
  },
  finaleCopyright: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.45)",
    marginTop: 12,
  },
});
