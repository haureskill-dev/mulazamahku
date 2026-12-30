import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { supabase } from "@/services/supabase";

interface RealtimeSyncOptions {
  /** Aktifkan/nonaktifkan listener (misal saat modal sedang tertutup) */
  enabled?: boolean;
  /** Interval penyegaran berkala saat layar aktif (ms) — menjaga sinkron walau tabel belum masuk publication */
  pollIntervalMs?: number;
}

/**
 * Menjaga data antara Aplikasi HP dan Web selalu sinkron secara otomatis melalui:
 *   1. Supabase Realtime (`postgres_changes`) pada tabel-tabel terkait
 *   2. Fokus tab browser (`focus` & `visibilitychange`) di Web
 *   3. Kembalinya aplikasi ke foreground (`AppState === "active"`) di HP
 *   4. Penyegaran ringan berkala saat layar aktif
 */
export function useRealtimeSync(
  tables: string[],
  onSync: () => void,
  options: RealtimeSyncOptions = {}
) {
  const { enabled = true, pollIntervalMs = 25000 } = options;
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const tablesKey = tables.join(",");

  useEffect(() => {
    if (!enabled || !tablesKey) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerSync = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onSyncRef.current();
      }, 280);
    };

    // 1. Supabase Realtime subscription
    const channelId = `sync_${tablesKey.replace(/,/g, "_")}_${Math.random().toString(36).slice(2, 8)}`;
    let channel = supabase.channel(channelId);
    for (const table of tablesKey.split(",").filter(Boolean)) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => triggerSync()
      );
    }
    channel.subscribe();

    // 2. Web window focus & tab visibility / Native AppState active
    let appStateSub: { remove: () => void } | null = null;
    const onWebVisible = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        triggerSync();
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("focus", triggerSync);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onWebVisible);
      }
    } else {
      appStateSub = AppState.addEventListener("change", (state) => {
        if (state === "active") triggerSync();
      });
    }

    // 3. Penyegaran ringan berkala ketika layar sedang aktif/terlihat
    let pollId: ReturnType<typeof setInterval> | null = null;
    if (pollIntervalMs > 0) {
      pollId = setInterval(() => {
        if (
          Platform.OS === "web" &&
          typeof document !== "undefined" &&
          document.visibilityState !== "visible"
        ) {
          return;
        }
        onSyncRef.current();
      }, pollIntervalMs);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (pollId) clearInterval(pollId);
      if (appStateSub) appStateSub.remove();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("focus", triggerSync);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", onWebVisible);
        }
      }
      supabase.removeChannel(channel);
    };
  }, [enabled, tablesKey, pollIntervalMs]);
}
