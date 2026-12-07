import { supabase } from "./supabase";
import { MudzakarahJawaban, MudzakarahTopic } from "@/types";
import { DUMMY_MUDZAKARAH } from "./dummyData";

const TOPICS_TABLE = "mudzakarah_topics";
const JAWABAN_TABLE = "mudzakarah_jawaban";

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

export const MudzakarahService = {
  async getAllTopics(): Promise<MudzakarahFetchResult> {
    try {
      const [{ data: topicRows, error: topicErr }, { data: jawabanRows, error: jawabanErr }] =
        await Promise.all([
          supabase.from(TOPICS_TABLE).select("*").order("created_at", { ascending: false }),
          supabase.from(JAWABAN_TABLE).select("*").order("created_at", { ascending: true }),
        ]);

      if (topicErr || jawabanErr) {
        const err = topicErr || jawabanErr;
        return {
          topics: [],
          fromSupabase: false,
          missingTable: isMissingTableError(err),
          error: err?.message,
        };
      }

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
    } catch (e: any) {
      return {
        topics: [],
        fromSupabase: false,
        error: e?.message || "Gagal terhubung ke server mudzakarah.",
      };
    }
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
      if (error) {
        return {
          success: false,
          missingTable: isMissingTableError(error),
          error: error.message,
        };
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Gagal menyimpan topik." };
    }
  },

  async createJawaban(
    topic: MudzakarahTopic | undefined,
    jawaban: MudzakarahJawaban,
    authorEmail?: string
  ): Promise<{ success: boolean; missingTable?: boolean; error?: string }> {
    try {
      // Pastikan topik induk sudah ada di Supabase sebelum insert balasan (misal topik awal/lokal)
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
      if (error) {
        return {
          success: false,
          missingTable: isMissingTableError(error),
          error: error.message,
        };
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Gagal menyimpan jawaban." };
    }
  },

  /**
   * Migrasi otomatis topik/jawaban lokal lama yang belum masuk ke Supabase
   * (misal kiriman sebelum tabel mudzakarah dibuat).
   */
  async syncLocalPendingToCloud(localTopics: MudzakarahTopic[], cloudTopics: MudzakarahTopic[]): Promise<boolean> {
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
