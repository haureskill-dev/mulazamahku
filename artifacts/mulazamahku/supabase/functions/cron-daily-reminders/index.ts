import { createClient } from "https://esm.sh/@supabase/supabase-js@2.105.4";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN") || null;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

function getTomorrowWibDateStr(): string {
  // WIB = UTC+7
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const tomorrowWib = new Date(nowWib.getTime() + 24 * 60 * 60 * 1000);
  const y = tomorrowWib.getUTCFullYear();
  const m = String(tomorrowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tomorrowWib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function extractTimeSnippet(text?: string | null): string {
  if (!text) return "";
  const m = text.match(/(\d{1,2}[.:]\d{2}(?:\s*(?:-|s\/?d\.?|sampai|hingga)\s*(?:\d{1,2}[.:]\d{2}|selesai))?)/i);
  return m ? m[1].trim() : "";
}

function extractJudulFromCaption(text?: string | null): string {
  if (!text) return "Kajian Mulazamah";
  const m = text.match(/(?:tema|materi|pembahasan|judul)\s*:?\s*([^\n]+)/i);
  return m && m[1]?.trim() ? m[1].replace(/[*_]/g, "").trim() : "Kajian Mulazamah";
}

function extractLokasiFromCaption(text?: string | null): string {
  if (!text) return "";
  const m = text.match(/(?:🕌|tempat|lokasi)\s*:?\s*([^\n]+)/i);
  return m && m[1]?.trim() ? m[1].replace(/[*_]/g, "").trim() : "";
}

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization");
    if (authHeader !== `Bearer ${supabaseServiceKey}`) {
      return new Response("Unauthorized", { status: 401 });
    }

    const tomorrowStr = getTomorrowWibDateStr();
    console.log(`[cron-daily-reminders] Cek flyer kajian untuk besok (${tomorrowStr} WIB)...`);

    // Patokan utama: HANYA kajian yang memiliki flyer aktif untuk tanggal besok
    const { data: flyersBesok, error: flyerError } = await supabase
      .from("flyers")
      .select("id, kajian_id, tanggal_berlaku, keterangan, created_at")
      .eq("tanggal_berlaku", tomorrowStr)
      .order("created_at", { ascending: false });

    if (flyerError) throw flyerError;

    if (!flyersBesok || flyersBesok.length === 0) {
      console.log(`[cron-daily-reminders] Tidak ada flyer kajian untuk besok (${tomorrowStr}).`);
      return new Response(
        JSON.stringify({ message: "Tidak ada flyer kajian untuk besok", tanggal: tomorrowStr }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Ambil kajian_batal & kajian_tambahan untuk melengkapi info & menyaring yang dibatalkan
    const [{ data: batalList }, { data: kajianList }] = await Promise.all([
      supabase.from("kajian_batal").select("kajian_id, tanggal, alasan").eq("tanggal", tomorrowStr),
      supabase.from("kajian_tambahan").select("id, judul, waktu, lokasi, hari, is_deleted"),
    ]);

    const activeFlyers = flyersBesok.filter((f: any) => {
      const isCancelled = (batalList || []).some((b: any) => b.kajian_id === f.kajian_id);
      return !isCancelled;
    });

    if (activeFlyers.length === 0) {
      return new Response(
        JSON.stringify({ message: "Semua flyer besok dibatalkan", tanggal: tomorrowStr }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log(`[cron-daily-reminders] Ditemukan ${activeFlyers.length} flyer aktif untuk besok.`);

    const { data: tokens, error: tokensError } = await supabase
      .from("push_tokens")
      .select("expo_token");

    if (tokensError) throw tokensError;

    if (!tokens || tokens.length === 0) {
      console.log("[cron-daily-reminders] Tidak ada push token terdaftar.");
      return new Response(JSON.stringify({ message: "Tidak ada token" }), { status: 200 });
    }

    const items = activeFlyers.map((f: any) => {
      const matched = (kajianList || []).find((k: any) => k.id === f.kajian_id && !k.is_deleted);
      const waktu = extractTimeSnippet(f.keterangan) || matched?.waktu || "";
      const lokasi = extractLokasiFromCaption(f.keterangan) || matched?.lokasi || "";
      const judul = extractJudulFromCaption(f.keterangan) || matched?.judul || "Kajian Mulazamah";
      return { flyerId: f.id, kajianId: f.kajian_id, judul, waktu, lokasi };
    });

    let body = "";
    if (items.length === 1) {
      const it = items[0];
      body = `Besok ada kajian "${it.judul}"${it.lokasi ? ` di ${it.lokasi}` : ""}${it.waktu ? ` pukul ${it.waktu}` : ""}. Jangan sampai terlewat!`;
    } else {
      const titles = items.map((i: any) => i.judul).join(", ");
      body = `Besok ada ${items.length} kajian terkonfirmasi flyer: ${titles}. Jangan sampai terlewat!`;
    }

    const messages = tokens.map((t: { expo_token: string }) => ({
      to: t.expo_token,
      sound: "default",
      title: "📚 Pengingat Kajian Besok",
      body,
      data: { type: "reminder", tanggal: tomorrowStr, flyerIds: items.map((i: any) => i.flyerId) },
      channelId: "kajian-reminders-v2",
      priority: "high",
    }));

    const batches = [];
    for (let i = 0; i < messages.length; i += 100) {
      batches.push(messages.slice(i, i + 100));
    }

    let totalSent = 0;
    let totalErrors = 0;
    const invalidTokens: string[] = [];

    for (const batch of batches) {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      if (expoAccessToken) {
        headers["Authorization"] = `Bearer ${expoAccessToken}`;
      }

      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(batch),
      });

      if (response.ok) {
        const result = await response.json();
        const tickets = result.data || [];

        for (let j = 0; j < tickets.length; j++) {
          const ticket = tickets[j];
          if (ticket.status === "ok") {
            totalSent++;
          } else {
            totalErrors++;
            if (ticket.details?.error === "DeviceNotRegistered") {
              invalidTokens.push(batch[j].to);
            }
          }
        }
      } else {
        totalErrors += batch.length;
      }
    }

    if (invalidTokens.length > 0) {
      for (const token of invalidTokens) {
        await supabase.from("push_tokens").delete().eq("expo_token", token);
      }
    }

    console.log(`[cron-daily-reminders] Sukses mengirim push notif H-1 flyer. Sent: ${totalSent}`);

    return new Response(
      JSON.stringify({
        success: true,
        tanggal: tomorrowStr,
        sent: totalSent,
        errors: totalErrors,
        flyerFound: items.length,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("[cron-daily-reminders] Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
