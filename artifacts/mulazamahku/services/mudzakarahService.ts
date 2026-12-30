import { supabase } from "./supabase";
import { CloudKvStore } from "./cloudKvStore";
import { MudzakarahJawaban, MudzakarahTopic } from "@/types";
import { DUMMY_MUDZAKARAH } from "./dummyData";

const TOPICS_TABLE = "mudzakarah_topics";
const JAWABAN_TABLE = "mudzakarah_jawaban";
const KV_NAMESPACE = "mudzakarah_v1";

interface MudzakarahCloudPayload {
  topics: MudzakarahTopic[];
  updatedAt: string;
}

export interface MudzakarahFetchResult {
  topics: MudzakarahTopic[];
  fromSupabase: boolean;
  missingTable?: boolean;
  error?: string;
}

function isMissingTableError(err: any): boolean {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

function mergeTopics(lists: MudzakarahTopic[][]): MudzakarahTopic[] {
  const map = new Map<string, MudzakarahTopic>();
  for (const list of lists) {
    for (const topic of list) {
      if (!topic?.id) continue;
      const existing = map.get(topic.id);
      if (!existing) {
        map.set(topic.id, {
          ...topic,
          jawaban: [...(topic.jawaban || [])],
        });
      } else {
        const jMap = new Map<string, MudzakarahJawaban>();
        for (const j of existing.jawaban || []) jMap.set(j.id, j);
        for (const j of topic.jawaban || []) jMap.set(j.id, j);
        const mergedJawaban = Array.from(jMap.values()).sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        map.set(topic.id, {
          ...existing,
          ...topic,
          jawaban: mergedJawaban,
        });
      }
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export const MudzakarahService = {
  async getAllTopics(): Promise<MudzakarahFetchResult> {
    try {
      const [{ data: topicRows, error: topicErr }, { data: jawabanRows, error: jawabanErr }] =
        await Promise.all([
          supabase.from(TOPICS_TABLE).select("*").order("created_at", { ascending: false }),
          supabase.from(JAWABAN_TABLE).select("*").order("created_at", { ascending: true }),
        ]);

      if (!topicErr && !jawabanErr) {
        const repliesByTopic: Record<string, MudzakarahJawaban[]> = {};
        for (const r of jawabanRows || []) {
          const mapped: MudzakarahJawaban = {
            id: r.id,
            topicId: r.topic_id,
            isi: r.isi,
            authorName: r.author_name || "Anonim",
            createdAt: r.created_at || new Date().toISOString(),
          };
          if (!repliesByTopic[mapped.topicId]) repliesByTopic[mapped.topicId] = [];
          repliesByTopic[mapped.topicId].push(mapped);
        }

        const topics: MudzakarahTopic[] = (topicRows || []).map((t: any) => ({
          id: t.id,
          judul: t.judul,
          pertanyaan: t.pertanyaan,
          authorName: t.author_name || "Anonim",
          createdAt: t.created_at || new Date().toISOString(),
          jawaban: repliesByTopic[t.id] || [],
        }));

        return { topics, fromSupabase: true };
      }

      const err = topicErr || jawabanErr;
      if (!isMissingTableError(err)) {
        return {
          topics: [],
          fromSupabase: false,
          error: err?.message,
        };
      }
    } catch {}

    // Fallback CloudKvStore agar topik & diskusi Mudzakarah tetap sinkron antar Aplikasi HP & Web
    const kv = await CloudKvStore.get<MudzakarahCloudPayload>(KV_NAMESPACE);
    if (kv.ok) {
      const cloudTopics = Array.isArray(kv.data?.topics) ? kv.data!.topics : [];
      const merged = mergeTopics([DUMMY_MUDZAKARAH, cloudTopics]);
      return { topics: merged, fromSupabase: true };
    }

    return {
      topics: [],
      fromSupabase: false,
      error: "Gagal terhubung ke server mudzakarah.",
    };
  },

  async createTopic(
    topic: MudzakarahTopic,
    authorEmail?: string
  ): Promise<{ success: boolean; missingTable?: boolean; error?: string }> {
    try {
      const { error } = await supabase.from(TOPICS_TABLE).upsert(
        {
          id: topic.id,
          judul: topic.judul,
          pertanyaan: topic.pertanyaan,
          author_name: topic.authorName,
          author_email: authorEmail || null,
          created_at: topic.createdAt,
        },
        { onConflict: "id" }
      );
      if (!error) return { success: true };
      if (!isMissingTableError(error)) {
        return { success: false, error: error.message };
      }
    } catch {}

    // Simpan ke CloudKvStore
    const kv = await CloudKvStore.get<MudzakarahCloudPayload>(KV_NAMESPACE);
    const existing = Array.isArray(kv.data?.topics) ? kv.data!.topics : DUMMY_MUDZAKARAH;
    const merged = mergeTopics([existing, [topic]]);
    const saved = await CloudKvStore.set<MudzakarahCloudPayload>(KV_NAMESPACE, {
      topics: merged,
      updatedAt: new Date().toISOString(),
    });
    return saved.ok ? { success: true } : { success: false, error: saved.error };
  },

  async createJawaban(
    topic: MudzakarahTopic | undefined,
    jawaban: MudzakarahJawaban,
    authorEmail?: string
  ): Promise<{ success: boolean; missingTable?: boolean; error?: string }> {
    try {
      if (topic) {
        await supabase.from(TOPICS_TABLE).upsert(
          {
            id: topic.id,
            judul: topic.judul,
            pertanyaan: topic.pertanyaan,
            author_name: topic.authorName,
            created_at: topic.createdAt,
          },
          { onConflict: "id" }
        );
      }

      const { error } = await supabase.from(JAWABAN_TABLE).upsert(
        {
          id: jawaban.id,
          topic_id: jawaban.topicId,
          isi: jawaban.isi,
          author_name: jawaban.authorName,
          author_email: authorEmail || null,
          created_at: jawaban.createdAt,
        },
        { onConflict: "id" }
      );
      if (!error) return { success: true };
      if (!isMissingTableError(error)) {
        return { success: false, error: error.message };
      }
    } catch {}

    // Simpan ke CloudKvStore
    const kv = await CloudKvStore.get<MudzakarahCloudPayload>(KV_NAMESPACE);
    const base = Array.isArray(kv.data?.topics) ? kv.data!.topics : DUMMY_MUDZAKARAH;
    const parent: MudzakarahTopic = topic
      ? { ...topic, jawaban: [...(topic.jawaban || []), jawaban] }
      : {
          id: jawaban.topicId,
          judul: "Diskusi Mudzakarah",
          pertanyaan: "",
          authorName: "Thalibul Ilmi",
          createdAt: jawaban.createdAt,
          jawaban: [jawaban],
        };
    const merged = mergeTopics([base, [parent]]);
    const saved = await CloudKvStore.set<MudzakarahCloudPayload>(KV_NAMESPACE, {
      topics: merged,
      updatedAt: new Date().toISOString(),
    });
    return saved.ok ? { success: true } : { success: false, error: saved.error };
  },

  async syncLocalPendingToCloud(
    localTopics: MudzakarahTopic[],
    cloudTopics: MudzakarahTopic[]
  ): Promise<boolean> {
    const cloudTopicIds = new Set(cloudTopics.map((t) => t.id));
    const cloudJawabanIds = new Set(
      cloudTopics.flatMap((t) => t.jawaban.map((j) => j.id))
    );
    const dummyIds = new Set(DUMMY_MUDZAKARAH.map((d) => d.id));
    const dummyJawabanIds = new Set(
      DUMMY_MUDZAKARAH.flatMap((d) => d.jawaban.map((j) => j.id))
    );

    let pushedAny = false;

    for (const localTopic of localTopics) {
      if (!cloudTopicIds.has(localTopic.id) && !dummyIds.has(localTopic.id)) {
        const res = await this.createTopic(localTopic);
        if (res.success) pushedAny = true;
      }
      for (const localJ of localTopic.jawaban) {
        if (!cloudJawabanIds.has(localJ.id) && !dummyJawabanIds.has(localJ.id)) {
          const res = await this.createJawaban(localTopic, localJ);
          if (res.success) pushedAny = true;
        }
      }
    }

    return pushedAny;
  },
};
