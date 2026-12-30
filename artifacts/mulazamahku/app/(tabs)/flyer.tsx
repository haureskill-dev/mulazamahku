import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  Alert,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Image as RNImage,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import { FlyerService, PreloadedImageData } from "@/services/flyerService";
import { KajianTambahanService, KajianTambahan } from "@/services/kajianTambahanService";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { scheduleAllKajianReminders } from "@/services/notificationService";
import { WebNotificationService } from "@/services/webNotificationService";
import { FullCalendarModal } from "@/components/FullCalendarModal";
import { DUMMY_KAJIAN } from "@/services/dummyData";
import { sortFlyersBySchedule } from "@/utils/kajianSchedule";
import { resolveKajianForFlyer, parseDateStrToLocal } from "@/utils/flyerMatcher";
import { toDateStr, formatMasehi } from "@/utils/dates";
import { Flyer, Kajian } from "@/types";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function FlyerScreen() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { user } = useAuth();

  const [flyerList, setFlyerList] = useState<Flyer[]>([]);
  const [customKajian, setCustomKajian] = useState<KajianTambahan[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [imageAspectRatios, setImageAspectRatios] = useState<Record<string, number>>({});
  const [copyTextModalVisible, setCopyTextModalVisible] = useState(false);
  const [copyTextContent, setCopyTextContent] = useState("");

  // State form upload
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewBase64, setPreviewBase64] = useState<PreloadedImageData | null>(null);
  const [selectedKajian, setSelectedKajian] = useState<string>("");
  const [keterangan, setKeterangan] = useState<string>("");
  const [editingFlyerId, setEditingFlyerId] = useState<string | null>(null);
  const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
  const [showKajianPicker, setShowKajianPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tanggalBerlaku, setTanggalBerlaku] = useState<string>("");
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);

  const fetchFlyers = useCallback(async () => {
    const [data, kajianData] = await Promise.all([
      FlyerService.getAllFlyers(),
      KajianTambahanService.getAll(),
    ]);
    setFlyerList(data);
    setCustomKajian(kajianData);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchFlyers();
    }, [fetchFlyers])
  );

  useRealtimeSync(["flyers", "kajian_tambahan"], fetchFlyers);

  // Sinkronkan daftar kajian dengan perubahan/penambahan terbaru dari database
  const allKajianList = useMemo(() => {
    const deletedIds = customKajian.filter((d) => d.is_deleted).map((d) => d.id);
    const activeCustom = customKajian.filter((d) => !d.is_deleted);
    const customIds = activeCustom.map((c) => c.id);
    const filteredDummy = DUMMY_KAJIAN.filter(
      (d) => !customIds.includes(d.id) && !deletedIds.includes(d.id)
    );
    return [...filteredDummy, ...activeCustom] as Kajian[];
  }, [customKajian]);

  useEffect(() => {
    flyerList.forEach(f => {
      if (f.image_url && !imageAspectRatios[f.id]) {
        RNImage.getSize(f.image_url, (width, height) => {
          if (width && height) {
            setImageAspectRatios(prev => ({ ...prev, [f.id]: width / height }));
          }
        }, () => {});
      }
    });
  }, [flyerList]);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFlyers();
    setRefreshing(false);
  };

  const pickImage = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Izin ditolak", "Maaf, kami membutuhkan izin untuk mengakses galeri Anda.");
        return;
      }
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
        base64: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const mimeType = asset.mimeType || "image/jpeg";
      const uri =
        asset.uri ||
        (asset.base64 ? `data:${mimeType};base64,${asset.base64}` : null);
      if (!uri) {
        if (Platform.OS === "web") window.alert("Gagal membaca gambar yang dipilih.");
        else Alert.alert("Error", "Gagal membaca gambar yang dipilih.");
        return;
      }

      setPreviewUri(uri);
      setPreviewBase64(asset.base64 ? { base64: asset.base64, mimeType } : null);
      setUploadErrorMsg(null);
      setShowUploadForm(true);
    } catch (e: any) {
      const msg = e?.message || "Gagal membuka pemilih gambar.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Error", msg);
    }
  };

  const formatDateDDMMYYYY = (date: Date): string => {
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const formatIsoToDDMMYYYY = (iso?: string | null): string => {
    if (!iso) return "";
    const d = parseDateStrToLocal(iso);
    return d ? formatDateDDMMYYYY(d) : iso;
  };

  const handleEditFlyer = (flyer: Flyer) => {
    setEditingFlyerId(flyer.id);
    setSelectedKajian(flyer.kajian_id);
    setKeterangan(flyer.keterangan || "");
    setTanggalBerlaku(formatIsoToDDMMYYYY(flyer.tanggal_berlaku));
    setPreviewUri(flyer.image_url);
    setPreviewBase64(null);
    setOriginalImageUrl(flyer.image_url);
    setUploadErrorMsg(null);
    setShowUploadForm(true);
  };

  const parseTanggalInput = (input: string): { valid: boolean; value: string } => {
    const trimmed = input.trim();
    if (!trimmed) return { valid: true, value: toDateStr(new Date()) };

    const validateYMD = (y: number, m: number, d: number): { valid: boolean; value: string } => {
      if (y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
        return { valid: false, value: "" };
      }
      const check = new Date(y, m - 1, d);
      if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
        return { valid: false, value: "" };
      }
      return {
        valid: true,
        value: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      };
    };

    // Format YYYY-MM-DD atau YYYY/MM/DD
    const isoMatch = trimmed.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
    if (isoMatch) {
      return validateYMD(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    }

    // Format DD-MM-YYYY, DD/MM/YYYY, DD.MM.YY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/);
    if (dmyMatch) {
      let y = Number(dmyMatch[3]);
      if (dmyMatch[3].length === 2) y += 2000;
      return validateYMD(y, Number(dmyMatch[2]), Number(dmyMatch[1]));
    }

    // Format teks Indonesia: mis. "8 Desember 2026" atau "Selasa, 08 Des 2026"
    const monthsMap: Record<string, number> = {
      jan: 1, januari: 1,
      feb: 2, februari: 2, peb: 2, pebruari: 2,
      mar: 3, maret: 3,
      apr: 4, april: 4,
      mei: 5, may: 5,
      jun: 6, juni: 6,
      jul: 7, juli: 7,
      agu: 8, ags: 8, agustus: 8, aug: 8,
      sep: 9, sept: 9, september: 9,
      okt: 10, oktober: 10, oct: 10,
      nov: 11, nop: 11, november: 11,
      des: 12, desember: 12, dec: 12,
    };
    const indoMatch = trimmed.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
    if (indoMatch && monthsMap[indoMatch[2]]) {
      return validateYMD(Number(indoMatch[3]), monthsMap[indoMatch[2]], Number(indoMatch[1]));
    }

    return { valid: false, value: "" };
  };

  const confirmUpload = async () => {
    setUploadErrorMsg(null);
    if (!selectedKajian || (!previewUri && !editingFlyerId)) {
      const msg = "Pilih kajian terlebih dahulu.";
      setUploadErrorMsg(msg);
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Data belum lengkap", msg);
      return;
    }

    const parsedDate = parseTanggalInput(tanggalBerlaku);
    if (!parsedDate.valid) {
      const msg = "Format tanggal tidak valid. Silakan pilih dari kalender atau ketik format DD/MM/YYYY (mis. 08/12/2026).";
      setUploadErrorMsg(msg);
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Tanggal Tidak Valid", msg);
      return;
    }

    if (Platform.OS !== "web")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setUploading(true);

    // Simpan ke variable lokal SEBELUM async — state bisa berubah kapan saja
    const isEditing = !!editingFlyerId;
    const currentEditingId = editingFlyerId;
    const finalTanggal = parsedDate.value;

    let success = false;
    let error: string | undefined = undefined;
    let pushResult: { sent: number; errors: number } | undefined = undefined;

    console.log("[Flyer Upload] Starting...", {
      editingFlyerId: currentEditingId,
      selectedKajian,
      finalTanggal,
      hasPreloadedBase64: !!previewBase64?.base64,
      previewUri: previewUri?.substring(0, 80),
    });

    if (currentEditingId) {
      const newImageUri = previewUri && previewUri !== originalImageUrl ? previewUri : undefined;
      const res = await FlyerService.updateFlyer(
        currentEditingId,
        selectedKajian,
        keterangan,
        finalTanggal,
        newImageUri,
        newImageUri ? previewBase64 : null
      );
      success = res.success;
      error = res.error;
    } else {
      if (!previewUri) {
        setUploading(false);
        return;
      }
      const res = await FlyerService.uploadFlyer(
        previewUri,
        selectedKajian,
        keterangan,
        finalTanggal,
        user?.nama ?? "Admin",
        previewBase64
      );
      success = res.success;
      error = res.error;
      pushResult = res.pushResult;
    }

    setUploading(false);

    if (success) {
      setShowUploadForm(false);
      setPreviewUri(null);
      setPreviewBase64(null);
      setSelectedKajian("");
      setKeterangan("");
      setTanggalBerlaku("");
      setEditingFlyerId(null);
      setOriginalImageUrl(null);
      setUploadErrorMsg(null);

      const action = isEditing ? "diperbarui" : "diupload";
      let msg = `Flyer berhasil ${action}.`;

      if (pushResult && !isEditing) {
        if (pushResult.sent > 0) {
          msg += `\n\n📨 Notifikasi terkirim ke ${pushResult.sent} perangkat.`;
        }
        if (pushResult.errors > 0) {
          msg += `\n⚠️ ${pushResult.errors} notifikasi gagal terkirim.`;
        }
      }

      console.log("[Flyer Upload] Success:", msg);
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Berhasil ✓", msg);

      fetchFlyers();
      if (Platform.OS !== "web") {
        scheduleAllKajianReminders(user?.role).catch(() => {});
      } else {
        FlyerService.getAllFlyers()
          .then((fresh) => WebNotificationService.syncFlyerReminders(fresh, allKajianList))
          .catch(() => {});
      }
    } else {
      const msg = error || "Terjadi kesalahan saat mengupload flyer.";
      setUploadErrorMsg(msg);
      console.error("[Flyer Upload] Failed:", msg);
      if (Platform.OS === "web") window.alert("Gagal: " + msg);
      else Alert.alert("Gagal", msg);
    }
  };

  const cancelUpload = () => {
    setShowUploadForm(false);
    setPreviewUri(null);
    setPreviewBase64(null);
    setSelectedKajian("");
    setKeterangan("");
    setTanggalBerlaku("");
    setEditingFlyerId(null);
    setOriginalImageUrl(null);
    setUploadErrorMsg(null);
  };

  const sortedFlyerList = useMemo(() => {
    return sortFlyersBySchedule(flyerList, allKajianList);
  }, [flyerList, allKajianList]);

  const getKajianTitle = (id: string) => {
    const k = allKajianList.find((x) => x.id === id);
    return k ? `${k.judul} (${k.hari})` : id;
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const handleDeleteFlyer = async (id: string) => {
    const doDelete = async () => {
      const { success, error } = await FlyerService.deleteFlyer(id);
      if (success) {
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        fetchFlyers();
        if (Platform.OS !== "web") {
          scheduleAllKajianReminders(user?.role).catch(() => {});
        } else {
          FlyerService.getAllFlyers()
            .then((fresh) => WebNotificationService.syncFlyerReminders(fresh, allKajianList))
            .catch(() => {});
        }
      } else {
        if (Platform.OS === "web") {
          window.alert(error || "Gagal menghapus flyer.");
        } else {
          Alert.alert("Gagal", error || "Gagal menghapus flyer.");
        }
      }
    };

    if (Platform.OS === "web") {
      const ok = window.confirm("Yakin ingin menghapus flyer ini?");
      if (ok) await doDelete();
    } else {
      Alert.alert(
        "Hapus Flyer",
        "Yakin ingin menghapus flyer ini?",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Hapus",
            style: "destructive",
            onPress: doDelete,
          },
        ]
      );
    }
  };

  const renderFlyerItem = ({ item }: { item: Flyer }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, width: "100%", maxWidth: 520, alignSelf: "center" }]}>
      <Image 
        source={{ uri: item.image_url }} 
        style={[styles.cardImage, { aspectRatio: imageAspectRatios[item.id] || 16 / 9, height: undefined, maxHeight: 420 }]} 
        contentFit="contain"
        onLoad={(e) => {
          const { width, height } = e.source;
          if (width && height) {
            setImageAspectRatios(prev => ({ ...prev, [item.id]: width / height }));
          }
        }}
      />
      <View style={styles.cardBody}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1, alignItems: "flex-start" }}>
            <Text style={[styles.cardTitle, { color: colors.foreground, textAlign: "left" }]}>
              {(() => {
                const resolved = resolveKajianForFlyer(item, allKajianList);
                return resolved ? `${resolved.judul} (${resolved.hari})` : getKajianTitle(item.kajian_id);
              })()}
            </Text>
            {item.keterangan ? (
              <Pressable
                onPress={() => {
                  setCopyTextContent(item.keterangan || "");
                  setCopyTextModalVisible(true);
                }}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, alignItems: "flex-start", width: "100%" }]}
              >
                <Text
                  style={[
                    styles.cardDesc,
                    {
                      color: colors.mutedForeground,
                      textAlign: "left",
                      writingDirection: "ltr",
                      width: "100%",
                    },
                    Platform.OS === "web" && ({ direction: "ltr" } as any),
                  ]}
                >
                  {item.keterangan}
                </Text>
                <Text style={{ color: colors.accentText, fontSize: 11, marginTop: 4, fontWeight: "500", textAlign: "left" }}>
                  Ketuk untuk menyalin teks
                </Text>
              </Pressable>
            ) : null}
          </View>
          {user?.role === "admin" && (
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Pressable
                onPress={() => handleEditFlyer(item)}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  { backgroundColor: pressed ? "#E5E7EB" : "#F3F4F6", borderColor: "#D1D5DB" },
                ]}
                hitSlop={8}
              >
                <Feather name="edit-2" size={14} color="#4B5563" />
              </Pressable>
              <Pressable
                onPress={() => handleDeleteFlyer(item.id)}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  { backgroundColor: pressed ? "#FEE2E2" : "#FFF1F2", borderColor: "#FECACA" },
                ]}
                hitSlop={8}
              >
                <Feather name="trash-2" size={14} color="#EF4444" />
              </Pressable>
            </View>
          )}
        </View>
        <View style={[styles.cardMeta, { justifyContent: "flex-start" }]}>
          <Feather name="user" size={11} color={colors.mutedForeground} />
          <Text style={[styles.cardMetaText, { color: colors.mutedForeground, textAlign: "left" }]}>
            {item.dibuat_oleh} · {formatDate(item.created_at)}
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Flyer Kajian</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Poster informasi dan pengumuman kajian terbaru.
        </Text>
      </View>

      {/* Tombol Upload untuk Admin */}
      {user?.role === "admin" && (
        <View style={{ paddingHorizontal: 20, marginBottom: 16, width: "100%", maxWidth: 560, alignSelf: "center" }}>
          <Pressable
            style={({ pressed }) => [
              styles.uploadBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={pickImage}
          >
            <Feather name="upload-cloud" size={18} color="#FFFFFF" />
            <Text style={styles.uploadBtnText}>Upload Flyer Baru</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
            Memuat flyer...
          </Text>
        </View>
      ) : sortedFlyerList.length === 0 ? (
        <View style={styles.centerContent}>
          <Feather name="image" size={48} color={colors.primary} style={{ opacity: 0.5, marginBottom: 16 }} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Belum ada flyer yang diupload.
          </Text>
        </View>
      ) : (
        <FlatList
          data={sortedFlyerList}
          keyExtractor={(item) => item.id}
          renderItem={renderFlyerItem}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 100 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
          }
        />
      )}

      {/* ── Modal Form Upload ─────────────────────── */}
      <Modal visible={showUploadForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={cancelUpload}>
        <KeyboardAvoidingView
          style={[styles.modalContainer, { backgroundColor: colors.background }]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalHeader, { backgroundColor: colors.background, borderBottomColor: colors.border, paddingTop: insets.top + 8 }]}>
            <Pressable onPress={cancelUpload} hitSlop={8}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingFlyerId ? "Edit Flyer" : "Upload Flyer Baru"}
            </Text>
            <View style={{ width: 22 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40, width: "100%", maxWidth: 560, alignSelf: "center" }}>
            {/* Preview gambar */}
            {editingFlyerId ? (
              <View>
                <Image source={{ uri: previewUri! }} style={styles.previewImage} contentFit="contain" />
                <Pressable
                  onPress={pickImage}
                  style={({ pressed }) => [{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 16,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                    alignSelf: "center",
                    marginTop: 8,
                    marginBottom: 12,
                    opacity: pressed ? 0.7 : 1,
                  }]}
                >
                  <Feather name="image" size={16} color={colors.accentText} />
                  <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.accentText }}>
                    Ganti Gambar
                  </Text>
                </Pressable>
              </View>
            ) : previewUri ? (
              <Image source={{ uri: previewUri }} style={styles.previewImage} contentFit="contain" />
            ) : null}

            {/* Pilih Kajian */}
            <Text style={[styles.formLabel, { color: colors.foreground }]}>Kajian *</Text>
            <Pressable
              style={[styles.formSelect, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => setShowKajianPicker(true)}
            >
              <Text style={[styles.formSelectText, { color: selectedKajian ? colors.foreground : colors.mutedForeground }]}>
                {selectedKajian ? getKajianTitle(selectedKajian) : "Pilih kajian..."}
              </Text>
              <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
            </Pressable>

            {/* Keterangan */}
            <Text style={[styles.formLabel, { color: colors.foreground }]}>Keterangan</Text>
            <TextInput
              value={keterangan}
              onChangeText={setKeterangan}
              placeholder="Tulis keterangan flyer..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.formInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              multiline
            />

            {/* Tanggal Kajian (Pilih dari Kalender atau ketik) */}
            <Text style={[styles.formLabel, { color: colors.foreground }]}>Tanggal Kajian *</Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={({ pressed }) => [
                styles.formSelect,
                {
                  backgroundColor: colors.card,
                  borderColor: tanggalBerlaku ? colors.primary : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                <Feather name="calendar" size={16} color={colors.accentText} />
                <Text
                  style={[
                    styles.formSelectText,
                    { color: tanggalBerlaku ? colors.foreground : colors.mutedForeground },
                  ]}
                >
                  {(() => {
                    const parsed = parseTanggalInput(tanggalBerlaku);
                    if (tanggalBerlaku && parsed.valid) {
                      const d = parseDateStrToLocal(parsed.value);
                      return d ? `${formatMasehi(d)} (${formatDateDDMMYYYY(d)})` : tanggalBerlaku;
                    }
                    return "Pilih tanggal dari kalender...";
                  })()}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </Pressable>

            <TextInput
              value={tanggalBerlaku}
              onChangeText={(t) => {
                setTanggalBerlaku(t);
                setUploadErrorMsg(null);
              }}
              placeholder="Atau ketik manual: 08/12/2026"
              placeholderTextColor={colors.mutedForeground}
              style={[
                styles.formInput,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  color: colors.foreground,
                  minHeight: 44,
                  marginTop: 8,
                },
              ]}
            />

            {uploadErrorMsg && (
              <View
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 10,
                  backgroundColor: colors.isDark ? "rgba(239,68,68,0.16)" : "#FEF2F2",
                  borderWidth: 1,
                  borderColor: colors.isDark ? "rgba(239,68,68,0.45)" : "#FECACA",
                }}
              >
                <Text
                  selectable
                  style={{
                    fontSize: 12,
                    fontFamily: "Inter_500Medium",
                    color: colors.isDark ? "#FCA5A5" : "#B91C1C",
                    lineHeight: 18,
                  }}
                >
                  ⚠️ {uploadErrorMsg}
                </Text>
              </View>
            )}

            {/* Tombol Kirim */}
            <Pressable
              style={({ pressed }) => [
                styles.sendBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={confirmUpload}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Feather name="send" size={18} color="#FFFFFF" />
                  <Text style={styles.sendBtnText}>{editingFlyerId ? "Simpan Perubahan" : "Upload Flyer"}</Text>
                </>
              )}
            </Pressable>
          </ScrollView>

          {/* Picker Kajian */}
          <Modal visible={showKajianPicker} animationType="slide" transparent>
            <View style={styles.pickerOverlay}>
              <View style={[styles.pickerContent, { backgroundColor: colors.card }]}>
                <View style={[styles.pickerHeader, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.pickerTitle, { color: colors.foreground }]}>Pilih Kajian</Text>
                  <Pressable onPress={() => setShowKajianPicker(false)}>
                    <Feather name="x" size={20} color={colors.foreground} />
                  </Pressable>
                </View>
                <ScrollView>
                  {allKajianList.map((k) => (
                    <Pressable
                      key={k.id}
                      style={({ pressed }) => [
                        styles.pickerItem,
                        {
                          borderBottomColor: colors.border,
                          backgroundColor: pressed ? colors.highlight : "transparent",
                        },
                      ]}
                      onPress={() => {
                        setSelectedKajian(k.id);
                        setShowKajianPicker(false);
                      }}
                    >
                      <Text style={[styles.pickerItemText, { color: colors.foreground }]}>{k.judul}</Text>
                      <Text style={[styles.pickerItemSub, { color: colors.mutedForeground }]}>
                        {k.hari} · {k.lokasi}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>
          {/* Modal Kalender Pilih Tanggal Kajian */}
          <FullCalendarModal
            visible={showDatePicker}
            onClose={() => setShowDatePicker(false)}
            kajianData={{ kajian: allKajianList, flyers: flyerList, batal: [] }}
            mode="pick"
            initialDate={parseDateStrToLocal(parseTanggalInput(tanggalBerlaku).value) || new Date()}
            onSelectDate={(date) => {
              setTanggalBerlaku(formatDateDDMMYYYY(date));
              setUploadErrorMsg(null);
            }}
          />
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal khusus untuk menyeleksi dan menyalin teks dengan leluasa */}
      <Modal
        visible={copyTextModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCopyTextModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 20 }}>
          <View style={{ width: "100%", maxHeight: "70%", backgroundColor: colors.background, borderRadius: 16, overflow: "hidden", elevation: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>Pilih Teks untuk Disalin</Text>
              <Pressable onPress={() => setCopyTextModalVisible(false)} style={{ padding: 4 }}>
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ paddingBottom: 24, alignItems: "flex-start", width: "100%" }}>
              <Text
                selectable={true}
                selectionColor={colors.primary}
                style={[
                  {
                    fontSize: 15,
                    fontFamily: "Inter_400Regular",
                    color: colors.foreground,
                    lineHeight: 24,
                    textAlign: "left",
                    writingDirection: "ltr",
                    width: "100%",
                  },
                  Platform.OS === "web" && ({ direction: "ltr", userSelect: "text" } as any),
                ]}
              >
                {copyTextContent}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 4, textAlign: "left" },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "left" },
  centerContent: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  loadingText: { marginTop: 12, fontSize: 14, fontFamily: "Inter_400Regular" },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center" },
  uploadBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 14, borderRadius: 12,
  },
  uploadBtnText: { color: "#FFFFFF", fontFamily: "Inter_600SemiBold", fontSize: 15 },
  card: { borderRadius: 14, borderWidth: 1, overflow: "hidden", marginBottom: 16 },
  cardImage: { width: "100%", backgroundColor: "rgba(0,0,0,0.05)" },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 4, textAlign: "left" },
  cardDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18, marginBottom: 8, textAlign: "left" },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 5, justifyContent: "flex-start" },
  cardMetaText: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "left" },
  deleteBtn: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 1,
    alignItems: "center", justifyContent: "center", marginLeft: 8,
  },

  // Modal
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold", flex: 1, textAlign: "center", marginHorizontal: 8 },
  previewImage: { width: "100%", height: 200, borderRadius: 12, marginBottom: 20, backgroundColor: "rgba(0,0,0,0.05)" },
  formLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginBottom: 6, marginTop: 12 },
  formSelect: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderWidth: 1, borderRadius: 10, padding: 12,
  },
  formSelectText: { fontSize: 14, fontFamily: "Inter_400Regular", flex: 1 },
  formInput: { borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 80, textAlignVertical: "top", fontFamily: "Inter_400Regular", fontSize: 14 },
  sendBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 16, borderRadius: 14, marginTop: 20,
  },
  sendBtnText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 17 },

  // Picker
  pickerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  pickerContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "60%" },
  pickerHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    padding: 16, borderBottomWidth: 1,
  },
  pickerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerItem: { padding: 16, borderBottomWidth: 1 },
  pickerItemText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pickerItemSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
});
