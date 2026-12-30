import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { DUMMY_KAJIAN, OJEK_CONTACTS } from "@/services/dummyData";
import { OjekService } from "@/services/ojekService";
import { OjekMuslimahContact } from "@/types";

// Lokasi unik dari semua kajian
const LOKASI_KAJIAN = Array.from(
  new Set(DUMMY_KAJIAN.filter((k) => k.status === "aktif").map((k) => k.lokasi))
);

interface OjekMuslimahModalProps {
  visible: boolean;
  onClose: () => void;
  /** Pre-fill lokasi tujuan, misal dari halaman detail kajian */
  defaultTujuan?: string;
}

export function OjekMuslimahModal({
  visible,
  onClose,
  defaultTujuan,
}: OjekMuslimahModalProps) {
  const colors = useColors();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [step, setStep] = useState<"pilih_tujuan" | "pilih_driver">("pilih_tujuan");
  const [tujuan, setTujuan] = useState(defaultTujuan ?? "");
  const [customTujuan, setCustomTujuan] = useState("");

  const [drivers, setDrivers] = useState<OjekMuslimahContact[]>(
    OJEK_CONTACTS.map((d) => ({ ...d, jenis: d.jenis ?? "motor" }))
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNama, setNewNama] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newJenis, setNewJenis] = useState<"motor" | "mobil">("mobil");
  const [newCatatan, setNewCatatan] = useState("");
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const loadDrivers = useCallback(async () => {
    const list = await OjekService.getAllDrivers();
    setDrivers(list);
  }, []);

  useRealtimeSync(["ojek_contacts", "kajian_progress"], loadDrivers, {
    enabled: visible,
  });

  const resetAddForm = () => {
    setNewNama("");
    setNewPhone("");
    setNewJenis("mobil");
    setNewCatatan("");
    setFormMsg(null);
    setShowAddForm(false);
  };

  const resetAndClose = () => {
    setStep("pilih_tujuan");
    setTujuan(defaultTujuan ?? "");
    setCustomTujuan("");
    resetAddForm();
    onClose();
  };

  const selectTujuan = (lokasi: string) => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTujuan(lokasi);
    setStep("pilih_driver");
  };

  const confirmCustomTujuan = () => {
    if (!customTujuan.trim()) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTujuan(customTujuan.trim());
    setStep("pilih_driver");
  };

  const notify = (title: string, msg: string) => {
    if (Platform.OS === "web") window.alert(msg);
    else Alert.alert(title, msg);
  };

  const handleSaveDriver = async () => {
    setFormMsg(null);
    if (!newNama.trim()) {
      setFormMsg("Nama driver wajib diisi.");
      return;
    }
    const cleanPhone = OjekService.normalizePhone(newPhone);
    if (!cleanPhone || cleanPhone.length < 10) {
      setFormMsg("Masukkan nomor WhatsApp yang valid (mis. 081234567890).");
      return;
    }

    setSaving(true);
    const res = await OjekService.addDriver(
      {
        nama: newNama.trim(),
        phone: cleanPhone,
        jenis: newJenis,
        catatan: newCatatan.trim() || undefined,
      },
      user?.email || user?.nama
    );
    setSaving(false);

    if (!res.success) {
      setFormMsg(res.error || "Gagal menambahkan driver.");
      return;
    }

    setDrivers(res.drivers);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    resetAddForm();

    if (!res.syncedToCloud && res.missingTable) {
      notify(
        "Tersimpan Lokal",
        "Driver berhasil ditambahkan di perangkat ini. Agar tersinkron ke semua HP & Web, jalankan file supabase_ojek_migration.sql di Supabase SQL Editor."
      );
    } else if (!res.syncedToCloud) {
      notify(
        "Tersimpan Lokal",
        `Driver berhasil ditambahkan secara lokal (belum tersinkron ke server: ${res.error || "koneksi"}).`
      );
    }
  };

  const handleDeleteDriver = (driver: OjekMuslimahContact) => {
    const confirmText = `Hapus driver "${driver.nama}" dari daftar?`;
    const doDelete = async () => {
      const res = await OjekService.deleteDriver(driver.id);
      setDrivers(res.drivers);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };

    if (Platform.OS === "web") {
      if (window.confirm(confirmText)) doDelete();
    } else {
      Alert.alert("Hapus Driver", confirmText, [
        { text: "Batal", style: "cancel" },
        { text: "Hapus", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  const openWhatsApp = async (driver: OjekMuslimahContact) => {
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const layanan = driver.jenis === "mobil" ? "mobil muslimah" : "ojek";
    const pesan = encodeURIComponent(
      `Assalamu'alaikum ${driver.nama},\n\nSaya ingin pesan ${layanan} ke:\n📍 ${tujuan}\n\nMohon infonya, apakah bisa? Jazakillahu khairan.`
    );

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(`https://api.whatsapp.com/send?phone=${driver.phone}&text=${pesan}`, "_blank");
    } else if (Platform.OS === "android") {
      const intentUrl = `intent://send?phone=${driver.phone}&text=${pesan}#Intent;scheme=whatsapp;package=com.whatsapp;end`;
      try {
        await Linking.openURL(intentUrl);
      } catch {
        await Linking.openURL(`https://api.whatsapp.com/send?phone=${driver.phone}&text=${pesan}`);
      }
    } else {
      await Linking.openURL(`https://api.whatsapp.com/send?phone=${driver.phone}&text=${pesan}`);
    }

    resetAndClose();
  };

  useEffect(() => {
    if (visible) {
      loadDrivers();
      setShowAddForm(false);
      setFormMsg(null);
      if (defaultTujuan) {
        setTujuan(defaultTujuan);
        setStep("pilih_driver");
      } else {
        setStep("pilih_tujuan");
        setTujuan("");
        setCustomTujuan("");
      }
    }
  }, [visible, defaultTujuan, loadDrivers]);

  const motorDrivers = drivers.filter((d) => d.jenis !== "mobil");
  const mobilDrivers = drivers.filter((d) => d.jenis === "mobil");

  const renderDriverCard = (driver: OjekMuslimahContact) => {
    const isMobil = driver.jenis === "mobil";
    return (
      <Pressable
        key={driver.id}
        onPress={() => openWhatsApp(driver)}
        style={({ pressed }) => [
          styles.driverCard,
          {
            backgroundColor: pressed ? colors.highlight : colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.driverAvatar,
            {
              backgroundColor: isMobil
                ? colors.isDark
                  ? "rgba(47,107,155,0.3)"
                  : "#E4EFF7"
                : colors.isDark
                ? "rgba(37,211,102,0.18)"
                : "#E6F6EC",
            },
          ]}
        >
          <Ionicons
            name={isMobil ? "car-outline" : "bicycle-outline"}
            size={20}
            color={isMobil ? colors.accentText : colors.isDark ? "#6EE7B7" : "#15803D"}
          />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.driverNameRow}>
            <Text style={[styles.driverName, { color: colors.foreground }]} numberOfLines={1}>
              {driver.nama}
            </Text>
            <View
              style={[
                styles.jenisBadge,
                {
                  backgroundColor: isMobil
                    ? colors.isDark
                      ? "rgba(212,183,118,0.18)"
                      : colors.goldLight
                    : colors.highlight,
                },
              ]}
            >
              <Text
                style={[
                  styles.jenisBadgeText,
                  { color: isMobil ? colors.goldForeground : colors.accentText },
                ]}
              >
                {isMobil ? "Mobil" : "Motor"}
              </Text>
            </View>
          </View>
          <Text style={[styles.driverPhone, { color: colors.mutedForeground }]}>
            +{driver.phone.replace(/^62/, "62 ")}
          </Text>
          {driver.catatan ? (
            <Text style={[styles.driverNote, { color: colors.mutedForeground }]} numberOfLines={1}>
              {driver.catatan}
            </Text>
          ) : null}
        </View>

        {isAdmin && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleDeleteDriver(driver);
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.deleteDriverBtn,
              {
                borderColor: colors.border,
                backgroundColor: pressed
                  ? "rgba(184,80,74,0.16)"
                  : colors.isDark
                  ? "rgba(255,255,255,0.04)"
                  : "#FAF5F5",
              },
            ]}
          >
            <Feather name="trash-2" size={14} color={colors.destructive} />
          </Pressable>
        )}

        <View style={[styles.waBtn, { backgroundColor: "#25A35A" }]}>
          <Feather name="send" size={14} color="#FFF" />
        </View>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={resetAndClose}
    >
      <Pressable style={styles.overlay} onPress={resetAndClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.card }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Handle bar */}
          <View style={[styles.handleBar, { backgroundColor: colors.border }]} />

          {/* Header */}
          <View style={styles.header}>
            {step === "pilih_driver" && !defaultTujuan && (
              <Pressable
                onPress={() => {
                  setStep("pilih_tujuan");
                  setShowAddForm(false);
                  if (Platform.OS !== "web")
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                hitSlop={8}
                style={styles.backBtn}
              >
                <Feather name="arrow-left" size={20} color={colors.foreground} />
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              <View style={styles.headerTitleRow}>
                <View style={[styles.headerIcon, { backgroundColor: colors.highlight }]}>
                  <Feather name="navigation" size={18} color={colors.accentText} />
                </View>
                <Text style={[styles.title, { color: colors.foreground }]}>
                  Ojek & Mobil Muslimah
                </Text>
              </View>
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                {step === "pilih_tujuan"
                  ? "Pilih tujuan perjalanan Anda"
                  : `Tujuan: ${tujuan}`}
              </Text>
            </View>
            <Pressable onPress={resetAndClose} hitSlop={8}>
              <Feather name="x" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>

          {/* ── Step 1: Pilih Tujuan ─────────────────────────── */}
          {step === "pilih_tujuan" && (
            <ScrollView
              style={styles.scrollBody}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                LOKASI KAJIAN
              </Text>
              {LOKASI_KAJIAN.map((lok) => (
                <Pressable
                  key={lok}
                  onPress={() => selectTujuan(lok)}
                  style={({ pressed }) => [
                    styles.lokasiItem,
                    {
                      backgroundColor: pressed ? colors.highlight : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.lokasiIcon, { backgroundColor: colors.highlight }]}>
                    <Feather name="map-pin" size={14} color={colors.accentText} />
                  </View>
                  <Text
                    style={[styles.lokasiText, { color: colors.foreground }]}
                    numberOfLines={1}
                  >
                    {lok}
                  </Text>
                  <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                </Pressable>
              ))}

              <Text
                style={[
                  styles.sectionLabel,
                  { color: colors.mutedForeground, marginTop: 20 },
                ]}
              >
                ATAU KETIK TUJUAN LAIN
              </Text>
              <View style={styles.customRow}>
                <TextInput
                  value={customTujuan}
                  onChangeText={setCustomTujuan}
                  placeholder="Misal: Rumah, Stasiun, dll."
                  placeholderTextColor={colors.mutedForeground}
                  style={[
                    styles.customInput,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      color: colors.foreground,
                    },
                  ]}
                />
                <Pressable
                  onPress={confirmCustomTujuan}
                  disabled={!customTujuan.trim()}
                  style={({ pressed }) => [
                    styles.customSendBtn,
                    {
                      backgroundColor: customTujuan.trim()
                        ? colors.primary
                        : colors.muted,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Feather
                    name="arrow-right"
                    size={18}
                    color={customTujuan.trim() ? "#FFF" : colors.mutedForeground}
                  />
                </Pressable>
              </View>
            </ScrollView>
          )}

          {/* ── Step 2: Pilih Driver ─────────────────────────── */}
          {step === "pilih_driver" && (
            <ScrollView
              style={styles.scrollBody}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View
                style={[
                  styles.tujuanBanner,
                  { backgroundColor: colors.highlight, borderColor: colors.border },
                ]}
              >
                <Feather name="map-pin" size={16} color={colors.accentText} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tujuanLabel, { color: colors.mutedForeground }]}>
                    Tujuan
                  </Text>
                  <Text style={[styles.tujuanValue, { color: colors.foreground }]}>
                    {tujuan}
                  </Text>
                </View>
              </View>

              {/* Header Pilih Driver + Tombol Tambah (HANYA ADMIN) */}
              <View style={styles.driverSectionHeader}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginBottom: 0 }]}>
                  PILIH DRIVER ({drivers.length})
                </Text>
                {isAdmin && (
                  <Pressable
                    onPress={() => {
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setShowAddForm((prev) => !prev);
                      setFormMsg(null);
                    }}
                    style={({ pressed }) => [
                      styles.addDriverBtn,
                      {
                        backgroundColor: showAddForm ? colors.muted : colors.primary,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Feather
                      name={showAddForm ? "x" : "plus"}
                      size={14}
                      color={showAddForm ? colors.foreground : "#FFFFFF"}
                    />
                    <Text
                      style={[
                        styles.addDriverBtnText,
                        { color: showAddForm ? colors.foreground : "#FFFFFF" },
                      ]}
                    >
                      {showAddForm ? "Tutup" : "Tambah Driver"}
                    </Text>
                  </Pressable>
                )}
              </View>

              {/* Form Tambah Driver (HANYA ADMIN) */}
              {isAdmin && showAddForm && (
                <View
                  style={[
                    styles.addFormCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.addFormTitle, { color: colors.foreground }]}>
                    Tambah Driver Baru (Ojek / Mobil Muslimah)
                  </Text>

                  {/* Pilihan Jenis Kendaraan */}
                  <View style={styles.jenisToggleRow}>
                    {(["mobil", "motor"] as const).map((j) => {
                      const active = newJenis === j;
                      return (
                        <Pressable
                          key={j}
                          onPress={() => setNewJenis(j)}
                          style={[
                            styles.jenisToggleBtn,
                            {
                              backgroundColor: active ? colors.primary : colors.card,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Ionicons
                            name={j === "mobil" ? "car-outline" : "bicycle-outline"}
                            size={16}
                            color={active ? "#FFFFFF" : colors.mutedForeground}
                          />
                          <Text
                            style={[
                              styles.jenisToggleText,
                              { color: active ? "#FFFFFF" : colors.foreground },
                            ]}
                          >
                            {j === "mobil" ? "Mobil Muslimah" : "Ojek Motor"}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <TextInput
                    value={newNama}
                    onChangeText={(t) => {
                      setNewNama(t);
                      setFormMsg(null);
                    }}
                    placeholder="Nama driver (mis. Ummu Aisyah)"
                    placeholderTextColor={colors.mutedForeground}
                    style={[
                      styles.addInput,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        color: colors.foreground,
                      },
                    ]}
                  />
                  <TextInput
                    value={newPhone}
                    onChangeText={(t) => {
                      setNewPhone(t);
                      setFormMsg(null);
                    }}
                    placeholder="Nomor WA (mis. 081234567890)"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="phone-pad"
                    style={[
                      styles.addInput,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        color: colors.foreground,
                      },
                    ]}
                  />
                  <TextInput
                    value={newCatatan}
                    onChangeText={setNewCatatan}
                    placeholder="Catatan area / kapasitas (opsional)"
                    placeholderTextColor={colors.mutedForeground}
                    style={[
                      styles.addInput,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        color: colors.foreground,
                      },
                    ]}
                  />

                  {formMsg && (
                    <Text style={[styles.formError, { color: colors.destructive }]}>
                      {formMsg}
                    </Text>
                  )}

                  <Pressable
                    onPress={handleSaveDriver}
                    disabled={saving}
                    style={({ pressed }) => [
                      styles.saveDriverBtn,
                      { backgroundColor: colors.primary, opacity: pressed || saving ? 0.8 : 1 },
                    ]}
                  >
                    <Feather name="check" size={16} color="#FFFFFF" />
                    <Text style={styles.saveDriverBtnText}>
                      {saving ? "Menyimpan..." : "Simpan Driver"}
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Daftar Mobil Muslimah */}
              {mobilDrivers.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <Text style={[styles.groupLabel, { color: colors.gold }]}>
                    MOBIL MUSLIMAH
                  </Text>
                  {mobilDrivers.map(renderDriverCard)}
                </View>
              )}

              {/* Daftar Ojek Motor */}
              {motorDrivers.length > 0 && (
                <View>
                  <Text style={[styles.groupLabel, { color: colors.accentText }]}>
                    OJEK MOTOR MUSLIMAH
                  </Text>
                  {motorDrivers.map(renderDriverCard)}
                </View>
              )}

              <Text style={[styles.footerNote, { color: colors.mutedForeground }]}>
                Pesan akan dikirim via WhatsApp dengan tujuan yang sudah terisi otomatis.
              </Text>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(14,25,36,0.48)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
    minHeight: 340,
    paddingBottom: Platform.OS === "web" ? 24 : 34,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 4,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  backBtn: {
    padding: 4,
    marginTop: 4,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginLeft: 44,
  },

  // Scroll
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },

  // Section
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.6,
    marginBottom: 10,
    marginTop: 4,
  },
  groupLabel: {
    fontSize: 10.5,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 2,
  },

  // Lokasi Items
  lokasiItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  lokasiIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  lokasiText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },

  // Custom input
  customRow: {
    flexDirection: "row",
    gap: 10,
  },
  customInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
  customSendBtn: {
    width: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  // Tujuan banner
  tujuanBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  tujuanLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 1,
  },
  tujuanValue: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },

  // Admin add driver header & form
  driverSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  addDriverBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  addDriverBtnText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  addFormCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  addFormTitle: {
    fontSize: 13.5,
    fontFamily: "Inter_700Bold",
  },
  jenisToggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  jenisToggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  jenisToggleText: {
    fontSize: 12.5,
    fontFamily: "Inter_600SemiBold",
  },
  addInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: "Inter_400Regular",
  },
  formError: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  saveDriverBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 2,
  },
  saveDriverBtnText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontFamily: "Inter_700Bold",
  },

  // Driver cards
  driverCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 9,
    gap: 12,
  },
  driverAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  driverNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  driverName: {
    fontSize: 14.5,
    fontFamily: "Inter_600SemiBold",
    flexShrink: 1,
  },
  jenisBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  jenisBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  driverPhone: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  driverNote: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  deleteDriverBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  waBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  // Footer
  footerNote: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 18,
  },
});
