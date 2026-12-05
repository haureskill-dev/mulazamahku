import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { StorageService } from "@/services/storage";
import { UserProfile, UserRole } from "@/types";
import { logUserLogin } from "@/services/userLogger";
import { supabase } from "@/services/supabase";
import { unregisterPushToken } from "@/services/pushTokenService";

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  signIn: (name: string, email: string, role: UserRole, options?: { isDeveloper?: boolean }) => Promise<void>;
  switchRole: (role: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  signIn: async () => {},
  switchRole: async () => {},
  signOut: async () => {},
  updateProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    StorageService.get<UserProfile>(StorageService.USER_KEY).then(async (saved) => {
      if (saved) {
        // Pastikan user lama yang belum punya role mendapat default "murid"
        if (!saved.role) saved.role = "murid";
        setUser(saved);

        // Heartbeat harian: pastikan pengguna aktif yang sudah login lama juga tercatat di user_logs
        if (!saved.isDeveloper && saved.email) {
          try {
            const todayKey = new Date().toISOString().slice(0, 10);
            const lastPing = await StorageService.get<string>("@mulazamahku_last_user_log_day");
            if (lastPing !== todayKey) {
              await StorageService.set("@mulazamahku_last_user_log_day", todayKey);
              logUserLogin(saved.nama, saved.email);
            }
          } catch {}
        }
      }
      setIsLoading(false);
    });
  }, []);

  const signIn = async (
    name: string,
    email: string,
    role: UserRole,
    options?: { isDeveloper?: boolean }
  ) => {
    const profile: UserProfile = {
      id: Date.now().toString(),
      nama: name,
      email: email,
      role: role,
      isDeveloper: options?.isDeveloper ?? false,
      totalKajian: 0,
      totalCatatan: 0,
      bergabungSejak: new Date().toISOString(),
    };
    await StorageService.set(StorageService.USER_KEY, profile);
    setUser(profile);

    // Fire-and-forget: catat login ke Supabase (kecuali akun developer agar log user tetap bersih)
    if (!options?.isDeveloper) {
      logUserLogin(name, email);
    }
  };

  const switchRole = async (role: UserRole) => {
    if (!user?.isDeveloper) return;
    const updatedUser: UserProfile = { ...user, role };
    await StorageService.set(StorageService.ACCESS_GATE_KEY, role);
    await StorageService.set(StorageService.USER_KEY, updatedUser);
    setUser(updatedUser);
  };

  const signOut = async () => {
    // Hapus push token dari Supabase sebelum logout
    try {
      await unregisterPushToken();
    } catch (e) {
      console.warn("[Auth] Gagal menghapus push token:", e);
    }

    try {
      await supabase.auth.signOut();
    } catch (e) {}
    
    await StorageService.remove(StorageService.USER_KEY);
    await StorageService.remove(StorageService.ACCESS_GATE_KEY);
    
    if (Platform.OS === "web") {
      window.location.replace("/");
    } else {
      setUser(null);
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    const updatedUser = { ...user, ...updates };
    await StorageService.set(StorageService.USER_KEY, updatedUser);
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, switchRole, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
