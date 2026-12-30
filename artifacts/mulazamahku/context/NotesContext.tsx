import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { StorageService } from "@/services/storage";
import { CloudKvStore } from "@/services/cloudKvStore";
import { Note } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

interface NotesCloudPayload {
  notes: Note[];
  deletedIds: string[];
  updatedAt: string;
}

interface NotesContextValue {
  notes: Note[];
  addNote: (note: Omit<Note, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  updateNote: (id: string, updates: Partial<Note>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
}

const NotesContext = createContext<NotesContextValue>({
  notes: [],
  addNote: async () => {},
  updateNote: async () => {},
  deleteNote: async () => {},
});

function mergeNotes(local: Note[], remote: Note[], deletedIds: Set<string>): Note[] {
  const map = new Map<string, Note>();
  for (const n of [...remote, ...local]) {
    if (!n?.id || deletedIds.has(n.id)) continue;
    const prev = map.get(n.id);
    if (!prev) {
      map.set(n.id, n);
    } else {
      const tPrev = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
      const tNext = new Date(n.updatedAt || n.createdAt || 0).getTime();
      if (tNext >= tPrev) map.set(n.id, n);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
  );
}

function notesSig(list: Note[]): string {
  return list.map((n) => `${n.id}:${n.updatedAt}:${n.judul}:${n.isi.length}`).join("|");
}

export function NotesProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const { user } = useAuth();
  const normalizedEmail = user?.email ? user.email.trim().toLowerCase() : "";

  const syncNotes = useCallback(async () => {
    if (!normalizedEmail) {
      setNotes([]);
      return;
    }

    const emailKey = `${StorageService.NOTES_KEY}_${normalizedEmail}`;
    const deletedKey = `${StorageService.NOTES_KEY}_deleted_${normalizedEmail}`;
    const kvKey = `notes_${normalizedEmail}`;

    let localNotes = (await StorageService.get<Note[]>(emailKey)) || [];
    if (localNotes.length === 0) {
      const legacyEmailNotes =
        user?.email && user.email !== normalizedEmail
          ? await StorageService.get<Note[]>(`${StorageService.NOTES_KEY}_${user.email}`)
          : null;
      const oldSaved = legacyEmailNotes || (await StorageService.get<Note[]>(StorageService.NOTES_KEY));
      if (oldSaved && oldSaved.length > 0) {
        localNotes = oldSaved;
        await StorageService.set(emailKey, oldSaved);
      }
    }
    const localDeleted = (await StorageService.get<string[]>(deletedKey)) || [];

    const cloud = await CloudKvStore.get<NotesCloudPayload>(kvKey);
    if (cloud.ok) {
      const remoteNotes = Array.isArray(cloud.data?.notes) ? cloud.data!.notes : [];
      const remoteDeleted = Array.isArray(cloud.data?.deletedIds) ? cloud.data!.deletedIds : [];
      const combinedDeleted = Array.from(new Set([...remoteDeleted, ...localDeleted]));
      const merged = mergeNotes(localNotes, remoteNotes, new Set(combinedDeleted));

      setNotes(merged);
      await Promise.all([
        StorageService.set(emailKey, merged),
        StorageService.set(deletedKey, combinedDeleted),
      ]);

      if (
        (!cloud.data && merged.length > 0) ||
        (cloud.data &&
          (notesSig(merged) !== notesSig(remoteNotes) ||
            combinedDeleted.length !== remoteDeleted.length))
      ) {
        await CloudKvStore.set<NotesCloudPayload>(kvKey, {
          notes: merged,
          deletedIds: combinedDeleted,
          updatedAt: new Date().toISOString(),
        });
      }
      return;
    }

    setNotes(mergeNotes(localNotes, [], new Set(localDeleted)));
  }, [normalizedEmail, user?.email]);

  useEffect(() => {
    syncNotes();
  }, [syncNotes]);

  useRealtimeSync(["kajian_progress"], syncNotes, { enabled: !!normalizedEmail });

  const persistNotes = async (updated: Note[], extraDeletedId?: string) => {
    setNotes(updated);
    if (!normalizedEmail) return;

    const emailKey = `${StorageService.NOTES_KEY}_${normalizedEmail}`;
    const deletedKey = `${StorageService.NOTES_KEY}_deleted_${normalizedEmail}`;
    const kvKey = `notes_${normalizedEmail}`;

    const localDeleted = (await StorageService.get<string[]>(deletedKey)) || [];
    const nextDeleted = extraDeletedId
      ? Array.from(new Set([...localDeleted, extraDeletedId]))
      : localDeleted;

    await Promise.all([
      StorageService.set(emailKey, updated),
      StorageService.set(deletedKey, nextDeleted),
    ]);

    await CloudKvStore.set<NotesCloudPayload>(kvKey, {
      notes: updated,
      deletedIds: nextDeleted,
      updatedAt: new Date().toISOString(),
    });
  };

  const addNote = async (note: Omit<Note, "id" | "createdAt" | "updatedAt">) => {
    const now = new Date().toISOString();
    const newNote: Note = {
      ...note,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    await persistNotes([newNote, ...notes]);
  };

  const updateNote = async (id: string, updates: Partial<Note>) => {
    const updated = notes.map((n) =>
      n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
    );
    await persistNotes(updated);
  };

  const deleteNote = async (id: string) => {
    await persistNotes(
      notes.filter((n) => n.id !== id),
      id
    );
  };

  return (
    <NotesContext.Provider value={{ notes, addNote, updateNote, deleteNote }}>
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  return useContext(NotesContext);
}
