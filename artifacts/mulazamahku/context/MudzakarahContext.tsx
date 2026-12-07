import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { StorageService } from "@/services/storage";
import { MudzakarahTopic, MudzakarahJawaban } from "@/types";
import { DUMMY_MUDZAKARAH } from "@/services/dummyData";
import { MudzakarahService } from "@/services/mudzakarahService";
import { supabase } from "@/services/supabase";
import { useAuth } from "@/context/AuthContext";

interface MudzakarahActionResult {
  success: boolean;
  syncedToCloud: boolean;
  missingTable?: boolean;
  error?: string;
}

interface MudzakarahContextValue {
  topics: MudzakarahTopic[];
  isLoading: boolean;
  isCloudSynced: boolean;
  refreshTopics: () => Promise<void>;
  addTopic: (topic: Omit<MudzakarahTopic, "id" | "createdAt" | "jawaban">) => Promise<MudzakarahActionResult>;
  addJawaban: (
    topicId: string,
    jawaban: Omit<MudzakarahJawaban, "id" | "createdAt" | "topicId">
  ) => Promise<MudzakarahActionResult>;
}

const MudzakarahContext = createContext<MudzakarahContextValue>({
  topics: [],
  isLoading: false,
  isCloudSynced: false,
  refreshTopics: async () => {},
  addTopic: async () => ({ success: false, syncedToCloud: false }),
  addJawaban: async () => ({ success: false, syncedToCloud: false }),
});

export function MudzakarahProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [topics, setTopics] = useState<MudzakarahTopic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCloudSynced, setIsCloudSynced] = useState(false);

  const refreshTopics = useCallback(async () => {
    const localSaved = (await StorageService.get<MudzakarahTopic[]>(StorageService.MUDZAKARAH_KEY)) || [];

    const cloudRes = await MudzakarahService.getAllTopics();
    if (cloudRes.fromSupabase) {
      setIsCloudSynced(true);

      // Migrasi otomatis topik/jawaban lokal lama yang belum tersinkron ke Supabase
      if (localSaved.length > 0) {
        const pushed = await MudzakarahService.syncLocalPendingToCloud(localSaved, cloudRes.topics);
        if (pushed) {
          const refreshed = await MudzakarahService.getAllTopics();
          if (refreshed.fromSupabase) {
            const finalTopics = refreshed.topics.length > 0 ? refreshed.topics : DUMMY_MUDZAKARAH;
            setTopics(finalTopics);
            await StorageService.set(StorageService.MUDZAKARAH_KEY, finalTopics);
            setIsLoading(false);
            return;
          }
        }
      }

      const finalTopics = cloudRes.topics.length > 0 ? cloudRes.topics : DUMMY_MUDZAKARAH;
      setTopics(finalTopics);
      await StorageService.set(StorageService.MUDZAKARAH_KEY, finalTopics);
      setIsLoading(false);
      return;
    }

    // Fallback offline / tabel belum dimigrasi
    setIsCloudSynced(false);
    if (localSaved.length > 0) {
      setTopics(localSaved);
    } else {
      setTopics(DUMMY_MUDZAKARAH);
      await StorageService.set(StorageService.MUDZAKARAH_KEY, DUMMY_MUDZAKARAH);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshTopics();
  }, [refreshTopics]);

  // Dengarkan perubahan real-time dari Supabase agar kiriman akun lain langsung muncul
  useEffect(() => {
    const channel = supabase
      .channel("mudzakarah-realtime-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "mudzakarah_topics" },
        () => {
          refreshTopics();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "mudzakarah_jawaban" },
        () => {
          refreshTopics();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshTopics]);

  const saveLocalTopics = async (updated: MudzakarahTopic[]) => {
    setTopics(updated);
    await StorageService.set(StorageService.MUDZAKARAH_KEY, updated);
  };

  const addTopic = async (
    topic: Omit<MudzakarahTopic, "id" | "createdAt" | "jawaban">
  ): Promise<MudzakarahActionResult> => {
    const newTopic: MudzakarahTopic = {
      ...topic,
      id: `mt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      jawaban: [],
    };

    // Optimistic update di lokal
    await saveLocalTopics([newTopic, ...topics]);

    // Simpan ke Supabase agar muncul di semua akun & perangkat
    const res = await MudzakarahService.createTopic(newTopic, user?.email);
    if (res.success) {
      setIsCloudSynced(true);
      refreshTopics();
      return { success: true, syncedToCloud: true };
    }
    return {
      success: true,
      syncedToCloud: false,
      missingTable: res.missingTable,
      error: res.error,
    };
  };

  const addJawaban = async (
    topicId: string,
    jawaban: Omit<MudzakarahJawaban, "id" | "createdAt" | "topicId">
  ): Promise<MudzakarahActionResult> => {
    const newJawaban: MudzakarahJawaban = {
      ...jawaban,
      id: `mj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      topicId,
      createdAt: new Date().toISOString(),
    };

    const parentTopic = topics.find((t) => t.id === topicId);
    const updated = topics.map((t) =>
      t.id === topicId ? { ...t, jawaban: [...t.jawaban, newJawaban] } : t
    );
    await saveLocalTopics(updated);

    const res = await MudzakarahService.createJawaban(parentTopic, newJawaban, user?.email);
    if (res.success) {
      setIsCloudSynced(true);
      refreshTopics();
      return { success: true, syncedToCloud: true };
    }
    return {
      success: true,
      syncedToCloud: false,
      missingTable: res.missingTable,
      error: res.error,
    };
  };

  return (
    <MudzakarahContext.Provider
      value={{ topics, isLoading, isCloudSynced, refreshTopics, addTopic, addJawaban }}
    >
      {children}
    </MudzakarahContext.Provider>
  );
}

export function useMudzakarah() {
  return useContext(MudzakarahContext);
}
