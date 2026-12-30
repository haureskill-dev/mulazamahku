import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { StorageService } from "@/services/storage";
import { CloudKvStore } from "@/services/cloudKvStore";
import { UserProfile, UserRole } from "@/types";
import { logUserLogin } from "@/services/userLogger";
import { supabase } from "@/services/supabase";
import { unregisterPushToken } from "@/services/pushTokenService";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

interface CloudUserProfileMeta {
  nama: string;
  updatedAt: string;
}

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

  const syncProfileFromCloud = useCallback(async (currentUser: UserProfile | null) => {
    if (!currentUser?.email) return;
    const emailKey = `profile_${currentUser.email.trim().toLowerCase()}`;
    const cloud = await CloudKvStore.get<CloudUserProfileMeta>(emailKey);
    if (cloud.ok && cloud.data?.nama && cloud.data.nama !== currentUser.nama) {
      const merged = { ...currentUser, nama: cloud.data.nama };
      await StorageService.set(StorageService.USER_KEY, merged);
      setUser(merged);
    }
  }, []);

  useEffect(() => {
    StorageService.get<UserProfile>(StorageService.USER_KEY).then(async (saved) => {
      if (saved) {
        if (!saved.role) saved.role = "murid";
        setUser(saved);
        syncProfileFromCloud(saved).catch(() => {});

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
  }, [syncProfileFromCloud]);

  useRealtimeSync(
    ["kajian_progress"],
    () => {
      syncProfileFromCloud(user).catch(() => {});
    },
    { enabled: !!user?.email, pollIntervalMs: 30000 }
  );

  const signIn = async (
    name: string,
    email: string,
    role: UserRole,
    options?: { isDeveloper?: boolean }
  ) => {
    let resolvedName = name;
    if (email) {
      const cloud = await CloudKvStore.get<CloudUserProfileMeta>(
        `profile_${email.trim().toLowerCase()}`
      );
      if (cloud.ok && cloud.data?.nama) {
        resolvedName = cloud.data.nama;
      }
    }

    const profile: UserProfile = {
      id: Date.now().toString(),
      nama: resolvedName,
      email: email,
      role: role,
      isDeveloper: options?.isDeveloper ?? false,
      totalKajian: 0,
      totalCatatan: 0,
      bergabungSejak: new Date().toISOString(),
    };
    await StorageService.set(StorageService.USER_KEY, profile);
    setUser(profile);

    if (!options?.isDeveloper) {
      logUserLogin(resolvedName, email);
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
    try {
      await unregisterPushToken();
    } catch (e) {
      console.warn("[Auth] Gagal menghapus push token:", e);
    }

    try {
      await supabase.auth.signOut();
    } catch {}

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

    if (updates.nama && updatedUser.email) {
      await CloudKvStore.set<CloudUserProfileMeta>(
        `profile_${updatedUser.email.trim().toLowerCase()}`,
        {
          nama: updates.nama,
          updatedAt: new Date().toISOString(),
        }
      );
    }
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
