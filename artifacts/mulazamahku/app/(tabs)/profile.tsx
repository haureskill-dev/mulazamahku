import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import React, { useState, useCallback, useMemo } from "react";
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { useMudzakarah } from "@/context/MudzakarahContext";
import { useColors } from "@/hooks/useColors";
import { DUMMY_KAJIAN } from "@/services/dummyData";
import { KajianTambahanService, KajianTambahan } from "@/services/kajianTambahanService";
import * as Updates from "expo-updates";
import { useThemeState, setThemeMode } from "@/services/themeStore";
import { supabase } from "@/services/supabase";
import { UserRole } from "@/types";
import { CinematicLandingPage } from "@/components/CinematicLandingPage";


function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

interface SettingItemProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}

function SettingItem({ icon, label, value, onPress, danger }: SettingItemProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingItem,
        { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          styles.settingIcon,
          {
            backgroundColor: danger
              ? colors.isDark
                ? "rgba(232,147,140,0.16)"
                : "#FEE8E8"
              : colors.highlight,
          },
        ]}
      >
        <Feather name={icon} size={16} color={danger ? colors.destructive : colors.accentText} />
      </View>
      <Text style={[styles.settingLabel, { color: danger ? colors.destructive : colors.foreground }]}>
        {label}
      </Text>
      <View style={styles.settingRight}>
        {value && (
          <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>{value}</Text>
        )}
        {onPress && (
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        )}
      </View>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, signOut, updateProfile, switchRole } = useAuth();
  const { notes } = useNotes();
  const { topics } = useMudzakarah();
  const themeState = useThemeState();

  const topInset = insets.top;
  const bottomInset = insets.bottom;

  const handleLogout = () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert("Keluar", "Yakin ingin keluar dari akun?", [
        { text: "Batal", style: "cancel" },
        {
          text: "Keluar",
          style: "destructive",
          onPress: () => signOut(),
        },
      ]);
    } else {
      const ok = window.confirm("Yakin ingin keluar dari akun?");
      if (ok) signOut();
    }
  };

  const [customKajianList, setCustomKajianList] = useState<KajianTambahan[]>([]);

  useFocusEffect(
    useCallback(() => {
      KajianTambahanService.getAll().then(setCustomKajianList);
    }, [])
  );

  // Sinkronkan total kajian dengan Jadwal Lengkap di Beranda
  const totalKajian = useMemo(() => {
    const deletedIds = customKajianList.filter((d) => d.is_deleted).map((d) => d.id);
    const filteredCustom =
      user?.role === "pengajar" || user?.role === "admin"
        ? customKajianList
        : customKajianList.filter((d) => d.is_public);
    const activeCustom = filteredCustom.filter((d) => !d.is_deleted);
    const customIds = activeCustom.map((c) => c.id);
    const filteredDummy = DUMMY_KAJIAN.filter(
      (d) => !customIds.includes(d.id) && !deletedIds.includes(d.id)
    );
    return filteredDummy.length + activeCustom.length;
  }, [customKajianList, user?.role]);
  const myTopics = topics.filter((t) => t.authorName === user?.nama).length;
  const [updating, setUpdating] = useState(false);

  // Edit Name State
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [landingModalVisible, setLandingModalVisible] = useState(false);
  const [newName, setNewName] = useState("");
  const [savingName, setSavingName] = useState(false);

  // Developer Mode: daftar pengguna bergabung dari user_logs
  const [usersModalVisible, setUsersModalVisible] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [onlyValidUsers, setOnlyValidUsers] = useState(true);
  const [joinedUsers, setJoinedUsers] = useState<
    { key: string; nama: string; email: string; platform: string; lastLogin: string; count: number; isValid: boolean }[]
  >([]);

  const isValidRealEmail = (email: string) => {
    const e = (email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e)) return false;
    // Abaikan domain demo/internal dan TLD typo seperti .co/.c tanpa .com/.id
    if (e.endsWith("@mulazamahku.com")) return false;
    if (e.endsWith("@gmail.co") || e.endsWith("@gmail.c")) return false;
    return true;
  };

  const fetchJoinedUsers = useCallback(async () => {
    setLoadingUsers(true);
    setUsersError(null);
    try {
      // Coba RPC gabungan lengkap (auth.users + user_logs) jika sudah dipasang di Supabase
      const rpcRes = await supabase.rpc("get_all_registered_users");

      const [logsRes, tokensRes, faedahRes, kajianRes] = await Promise.all([
        supabase
          .from("user_logs")
          .select("nama, email, platform, logged_in_at")
          .order("logged_in_at", { ascending: false })
          .range(0, 4999),
        supabase
          .from("push_tokens")
          .select("user_name, user_role, expo_token, updated_at, created_at")
          .order("updated_at", { ascending: false })
          .range(0, 4999),
        supabase
          .from("faedah")
          .select("uploader_name, uploader_email, created_at")
          .order("created_at", { ascending: false })
          .range(0, 1999),
        supabase
          .from("kajian_tambahan")
          .select("created_by_email, created_at")
          .order("created_at", { ascending: false })
          .range(0, 1999),
      ]);

      const map = new Map<
        string,
        { key: string; nama: string; email: string; platform: string; lastLogin: string; count: number; isValid: boolean }
      >();

      const upsertUser = (nama: string, email: string, platform: string, ts: string) => {
        const cleanEmail = (email || "").trim().toLowerCase();
        const cleanName = (nama || "").trim() || "-";
        const key = cleanEmail || `name:${cleanName.toLowerCase()}`;
        const existing = map.get(key);
        const valid = isValidRealEmail(cleanEmail);
        if (!existing) {
          map.set(key, {
            key,
            nama: cleanName,
            email: cleanEmail || "-",
            platform: platform || "-",
            lastLogin: ts || "",
            count: 1,
            isValid: valid,
          });
        } else {
          existing.count += 1;
          // Pilih nama paling lengkap (bukan "Test" / singkatan pendek)
          if (cleanName.length > existing.nama.length && !/^test/i.test(cleanName)) {
            existing.nama = cleanName;
          }
          if (ts && (!existing.lastLogin || new Date(ts).getTime() > new Date(existing.lastLogin).getTime())) {
            existing.lastLogin = ts;
          }
        }
      };

      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        for (const row of rpcRes.data as any[]) {
          const cleanEmail = (row.email || "").trim().toLowerCase();
          const cleanName = (row.nama || "").trim() || "-";
          const key = cleanEmail || `name:${cleanName.toLowerCase()}`;
          map.set(key, {
            key,
            nama: cleanName,
            email: cleanEmail || "-",
            platform: row.platform || "google",
            lastLogin: row.last_login || "",
            count: Number(row.login_count) || 1,
            isValid: isValidRealEmail(cleanEmail),
          });
        }
      }

      if (!logsRes.error && logsRes.data) {
        for (const row of logsRes.data as any[]) {
          upsertUser(row.nama, row.email, row.platform, row.logged_in_at);
        }
      }

      if (!faedahRes.error && faedahRes.data) {
        for (const row of faedahRes.data as any[]) {
          if (row.uploader_email) {
            upsertUser(row.uploader_name, row.uploader_email, "faedah", row.created_at);
          }
        }
      }

      if (!kajianRes.error && kajianRes.data) {
        for (const row of kajianRes.data as any[]) {
          if (row.created_by_email) {
            upsertUser(row.created_by_email.split("@")[0], row.created_by_email, "jadwal", row.created_at);
          }
        }
      }

      if (!tokensRes.error && tokensRes.data) {
        for (const row of tokensRes.data as any[]) {
          const nama = (row.user_name || "").trim();
          if (!nama) continue;
          const alreadyExists = Array.from(map.values()).some(
            (v) => v.nama.toLowerCase() === nama.toLowerCase()
          );
          if (!alreadyExists) {
            map.set(`token:${nama.toLowerCase()}`, {
              key: `token:${nama.toLowerCase()}`,
              nama,
              email: `Peran: ${row.user_role || "murid"}`,
              platform: "mobile",
              lastLogin: row.updated_at || row.created_at || "",
              count: 1,
              isValid: true,
            });
          }
        }
      }

      if (map.size === 0 && logsRes.error) {
        setUsersError(`Gagal membaca user_logs: ${logsRes.error.message}`);
      } else {
        const sorted = Array.from(map.values()).sort(
          (a, b) => new Date(b.lastLogin || 0).getTime() - new Date(a.lastLogin || 0).getTime()
        );
        setJoinedUsers(sorted);
      }
    } catch (e: any) {
      setUsersError(e?.message || "Gagal memuat daftar pengguna.");
    }
    setLoadingUsers(false);
  }, []);

  const handleSaveName = async () => {
    if (!newName.trim()) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSavingName(true);
    await updateProfile({ nama: newName.trim() });
    setSavingName(false);
    setEditModalVisible(false);
  };

  const handleCheckUpdate = async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setUpdating(true);

    if (Platform.OS === "web") {
      // Web tidak mendukung expo-updates, cukup reload halaman
      setTimeout(() => {
        setUpdating(false);
        const ok = window.confirm("Muat ulang halaman untuk mendapatkan versi terbaru?");
        if (ok) window.location.reload();
      }, 800);
      return;
    }

    try {
      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        await Updates.fetchUpdateAsync();
        Alert.alert("Pembaruan Tersedia", "Aplikasi akan dimuat ulang untuk menerapkan pembaruan.", [
          { text: "Muat Ulang", onPress: () => Updates.reloadAsync() },
        ]);
      } else {
        Alert.alert("Sudah Terbaru", "Aplikasi Anda sudah menggunakan versi terbaru.");
      }
    } catch (e) {
      Alert.alert("Gagal", "Tidak dapat memeriksa pembaruan. Pastikan Anda terhubung ke internet.");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: bottomInset + 90 }}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.profileHeader,
          { backgroundColor: colors.isDark ? colors.header : colors.primary, paddingTop: topInset + 16 },
        ]}
      >
        <View style={styles.logoContainer}>
          <Image
            source={require("@/assets/images/logo.png")}
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>
        <View style={[styles.avatar, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
          <Text style={styles.avatarLetter}>
            {(user?.nama ?? "M").charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <Text style={styles.name}>{user?.nama ?? "Muslimah"}</Text>
          <Pressable 
            onPress={() => {
              setNewName(user?.nama ?? "");
              setEditModalVisible(true);
            }}
            hitSlop={12}
            style={({pressed}) => ({ opacity: pressed ? 0.5 : 0.9 })}
          >
            <Feather name="edit-2" size={14} color="#FFFFFF" />
          </Pressable>
        </View>

        <Text style={styles.email}>{user?.email ?? ""}</Text>
        {user?.bergabungSejak && (
          <Text style={[styles.since, { marginBottom: 8 }]}>
            Bergabung {formatDate(user.bergabungSejak)}
          </Text>
        )}
        {user?.role && (
          <View style={styles.roleBadge}>
            <Feather 
              name={user.role === "pengajar" ? "award" : user.role === "admin" ? "settings" : "book-open"} 
              size={12} 
              color="#C9A227" 
            />
            <Text style={styles.roleBadgeText}>
              {user.role === "pengajar" ? "Pengajar" : user.role === "admin" ? "Admin" : "Murid"}
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.statsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.statCol}>
          <Text style={[styles.statNum, { color: colors.accentText }]}>{totalKajian}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Total Kajian</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statNum, { color: colors.accentText }]}>0</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Faedah</Text>
        </View>
        {user?.role !== "pengajar" && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: colors.accentText }]}>{notes.length}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Catatan</Text>
            </View>
          </>
        )}
        {user?.role !== "pengajar" && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: colors.accentText }]}>{myTopics}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Mudzakarah</Text>
            </View>
          </>
        )}
      </View>

            {user?.isDeveloper && (
        <View style={[styles.devCard, { backgroundColor: colors.card, borderColor: colors.gold }]}>
          <View style={styles.devHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Feather name="terminal" size={16} color={colors.gold} />
              <Text style={[styles.devTitle, { color: colors.foreground }]}>Mode Developer</Text>
            </View>
            <View style={[styles.devBadge, { backgroundColor: "rgba(201,162,39,0.18)" }]}>
              <Text style={[styles.devBadgeText, { color: colors.gold }]}>DEV</Text>
            </View>
          </View>
          <Text style={[styles.devSub, { color: colors.mutedForeground }]}>
            Ganti peran langsung tanpa kode akses untuk pengujian:
          </Text>
          <View style={styles.devRoleRow}>
            {(["murid", "pengajar", "admin"] as UserRole[]).map((r) => {
              const active = user.role === r;
              const label = r === "murid" ? "User / Murid" : r === "pengajar" ? "Pengajar" : "Admin";
              return (
                <Pressable
                  key={r}
                  onPress={() => {
                    if (Platform.OS !== "web") Haptics.selectionAsync();
                    switchRole(r);
                  }}
                  style={({ pressed }) => [
                    styles.devRoleBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.devRoleText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => {
              const next = !usersModalVisible;
              setUsersModalVisible(next);
              if (next) fetchJoinedUsers();
            }}
            style={({ pressed }) => [
              styles.devUsersBtn,
              { backgroundColor: colors.highlight, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Feather name="users" size={15} color={colors.accentText} />
            <Text style={[styles.devUsersBtnText, { color: colors.accentText }]}>
              {usersModalVisible ? "Tutup Daftar Pengguna" : "Lihat Pengguna yang Bergabung"}
            </Text>
            <Feather name={usersModalVisible ? "chevron-up" : "chevron-down"} size={15} color={colors.accentText} />
          </Pressable>

          {usersModalVisible && (
            <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: colors.foreground }}>
                  Terdaftar ({(onlyValidUsers ? joinedUsers.filter((u) => u.isValid) : joinedUsers).length} pengguna)
                </Text>
                <Pressable onPress={fetchJoinedUsers} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Feather name="refresh-cw" size={13} color={colors.accentText} />
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.accentText }}>Muat Ulang</Text>
                </Pressable>
              </View>

              <View style={{ flexDirection: "row", gap: 6, marginBottom: 10 }}>
                <Pressable
                  onPress={() => setOnlyValidUsers(true)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: onlyValidUsers ? colors.primary : colors.surface,
                    borderWidth: 1,
                    borderColor: onlyValidUsers ? colors.primary : colors.border,
                  }}
                >
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: onlyValidUsers ? "#FFF" : colors.foreground }}>
                    Email Valid ({joinedUsers.filter((u) => u.isValid).length})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setOnlyValidUsers(false)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: !onlyValidUsers ? colors.primary : colors.surface,
                    borderWidth: 1,
                    borderColor: !onlyValidUsers ? colors.primary : colors.border,
                  }}
                >
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: !onlyValidUsers ? "#FFF" : colors.foreground }}>
                    Semua Log ({joinedUsers.length})
                  </Text>
                </Pressable>
              </View>

              {loadingUsers ? (
                <View style={{ alignItems: "center", paddingVertical: 18 }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={{ marginTop: 6, color: colors.mutedForeground, fontSize: 12 }}>
                    Memuat data pengguna...
                  </Text>
                </View>
              ) : usersError ? (
                <View style={{ paddingVertical: 12 }}>
                  <Text style={{ color: colors.destructive, fontSize: 12 }}>{usersError}</Text>
                </View>
              ) : joinedUsers.length === 0 ? (
                <View style={{ paddingVertical: 12 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                    Belum ada data pengguna yang tercatat di Supabase.
                  </Text>
                </View>
              ) : (
                (onlyValidUsers ? joinedUsers.filter((u) => u.isValid) : joinedUsers).map((u) => (
                  <View
                    key={u.key}
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: colors.foreground, flex: 1 }}>
                        {u.nama}
                      </Text>
                      <View style={{ backgroundColor: colors.highlight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                        <Text style={{ fontSize: 9.5, fontFamily: "Inter_600SemiBold", color: colors.accentText, textTransform: "uppercase" }}>
                          {u.platform}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 11.5, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
                      {u.email}
                    </Text>
                    {u.lastLogin ? (
                      <Text style={{ fontSize: 10.5, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
                        Terakhir aktif: {formatDate(u.lastLogin)} · {u.count}x masuk
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>AKTIVITAS</Text>
        <View style={[styles.settingGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingItem
            icon="book-open"
            label="Semua Kajian"
            value={`${totalKajian} kajian`}
            onPress={() => router.push("/(tabs)")}
          />
          <SettingItem
            icon="image"
            label="Pojok Baca & Faedah"
            value="Buka"
            onPress={() => router.push("/(tabs)/pojok-baca" as any)}
          />
          {user?.role !== "pengajar" && (
            <SettingItem
              icon="edit-3"
              label="Catatan Saya"
              value={`${notes.length} catatan`}
              onPress={() => router.push("/(tabs)/notes")}
            />
          )}
          {user?.role !== "pengajar" && (
            <SettingItem
              icon="message-circle"
              label="Mudzakarah"
              value={`${topics.length} topik`}
              onPress={() => router.push("/(tabs)/mudzakarah")}
            />
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>TENTANG</Text>
        <View style={[styles.settingGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingItem icon="info" label="Versi Aplikasi" value="1.0.1" />
          <SettingItem
            icon="compass"
            label="Mutiara Mulazamah"
            value="Buka"
            onPress={() => {
              if (Platform.OS !== "web") Haptics.selectionAsync();
              setLandingModalVisible(true);
            }}
          />
          <SettingItem icon="heart" label="Mulazamahku" value="Thalabul 'Ilmi" />
          <Pressable
            onPress={handleCheckUpdate}
            disabled={updating}
            style={({ pressed }) => [
              styles.settingItem,
              { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={[styles.settingIcon, { backgroundColor: colors.highlight }]}>
              {updating ? (
                <ActivityIndicator size={16} color={colors.accentText} />
              ) : (
                <Feather name="refresh-cw" size={16} color={colors.accentText} />
              )}
            </View>
            <Text style={[styles.settingLabel, { color: colors.foreground }]}>
              {updating ? "Memeriksa..." : "Cek Pembaruan"}
            </Text>
            <View style={styles.settingRight}>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </View>
          </Pressable>
        </View>
      </View>


      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>TAMPILAN</Text>
        <View style={[styles.settingGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingItem
            icon={themeState.mode === "auto" ? "clock" : themeState.scheme === "dark" ? "moon" : "sun"}
            label="Mode Tampilan"
            value={
              themeState.mode === "auto"
                ? `Otomatis (${themeState.scheme === "dark" ? "Malam" : "Siang"})`
                : themeState.mode === "dark"
                ? "Selalu Gelap"
                : "Selalu Terang"
            }
            onPress={() => {
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              const next = themeState.mode === "auto" ? "light" : themeState.mode === "light" ? "dark" : "auto";
              setThemeMode(next);
            }}
          />
        </View>
        <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 6, marginHorizontal: 4, lineHeight: 16 }}>
          {themeState.mode === "auto"
            ? "Otomatis: Terang di siang hari (06.00 – 18.00), Gelap saat malam tiba."
            : "Sentuh untuk berganti antara Otomatis, Terang, atau Gelap."}
        </Text>
      </View>

      <View style={styles.section}>
        <View style={[styles.settingGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingItem
            icon="log-out"
            label="Keluar"
            onPress={handleLogout}
            danger
          />
        </View>
      </View>

      <Text style={[styles.footer, { color: colors.mutedForeground }]}>
        "Menuntut ilmu itu wajib atas setiap muslim."
      </Text>

    </ScrollView>

      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Nama</Text>
            <TextInput
              style={[
                styles.modalInput,
                { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.surface }
              ]}
              value={newName}
              onChangeText={setNewName}
              placeholder="Masukkan nama Anda"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: colors.surface }]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Batal</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveName}
                disabled={savingName || !newName.trim()}
              >
                {savingName ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Simpan</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={landingModalVisible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setLandingModalVisible(false)}
      >
        <CinematicLandingPage onEnter={() => setLandingModalVisible(false)} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  profileHeader: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  logoContainer: {
    width: 68,
    height: 68,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  headerLogo: {
    width: "100%",
    height: "100%",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarLetter: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
  name: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  email: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.75)",
    marginBottom: 4,
  },
  since: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.6)",
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(191,161,95,0.22)",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 6,
    marginBottom: 4,
  },
  roleBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#DFC892",
  },
  statsCard: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  statCol: {
    flex: 1,
    alignItems: "center",
  },
  statNum: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
    textAlign: "center",
  },
  divider: {
    width: 1,
    marginVertical: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  settingGroup: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  settingRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  settingValue: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    fontStyle: "italic",
    marginHorizontal: 32,
    marginTop: 28,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  modalBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 80,
    alignItems: "center",
  },
  devCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
  },
  devHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  devTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  devBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  devBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  devSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginBottom: 10,
  },
  devRoleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  devRoleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  devRoleText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  devUsersBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  devUsersBtnText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  modalBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});
