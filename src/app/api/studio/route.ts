import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const maxDuration = 60;
function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
function signedUrl(raw: unknown) {
  if (typeof raw !== "string" || new URL(raw).protocol !== "https:") throw Error();
  return raw;
}

export async function POST(req: Request) {
  const key = process.env.SARVAM_API_KEY;
  const owner = process.env.SAATHSET_STUDIO_USER_ID;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!owner || !token || !key || !url || !pub) return reply({ enabled: false }, 403);
  if (Number(req.headers.get("content-length")) > 1024) return reply({}, 413);
  try {
    const db = createClient(url, pub, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await db.auth.getUser(token);
    if (error || data.user?.id !== owner) return reply({ enabled: false }, 403);
    const input = await req.json().catch(() => null);
    if (input?.action === "access") return reply({ enabled: true });
    const sign = (id: string) =>
      createHmac("sha256", key).update(`weekly:${owner}:${id}`).digest("hex");
    async function api(path: string, body?: object) {
      const res = await fetch(`https://api.sarvam.ai/${path}`, {
        method: body ? "POST" : "GET",
        headers: { "api-subscription-key": key as string, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      return res.json();
    }
    const jobs = "dubbing/jobs";
    if (input?.action === "check") {
      const { id, ticket } = input;
      if (typeof id !== "string" || !/^[-\w]{1,150}$/.test(id) || ticket !== sign(id))
        return reply({}, 403);
      const path = `${jobs}/${id}`;
      const state = (await api(`${path}/live-status`)).data;
      if (["failed", "cancelled", "canceled"].includes(state.status))
        return reply({ failed: true });
      if (state.status !== "completed") return reply({ pending: true });
      const files = (await api(`${path}/export-status`)).data.exports;
      const audio = files.find(
        (f: { export_type: string; is_stale: boolean }) =>
          f.export_type === "audio" && !f.is_stale,
      );
      if (audio?.status === "failed") return reply({ failed: true });
      return audio?.status === "completed" && audio.download_url
        ? reply({ url: signedUrl(audio.download_url) })
        : reply({ pending: true });
    }
    const { lang, sets, days } = input ?? {};
    if (
      input?.action !== "dub" ||
      !["hi-IN", "ta-IN", "kn-IN"].includes(lang) ||
      !Number.isInteger(sets) ||
      sets < 1 ||
      sets > 999 ||
      !Number.isInteger(days) ||
      days < 0 ||
      days > Math.min(7, sets)
    )
      return reply({}, 400);
    const text =
      "My weekly training recap with SaathSet. I logged " +
      sets +
      (sets === 1 ? " set" : " sets") +
      " and finished my workout on " +
      days +
      (days === 1 ? " day." : " days.") +
      " One set at a time.";
    const speech = await api("text-to-speech", {
      text,
      language_code: "en-IN",
      model: "bulbul:v3",
      speaker: "kavya",
      output_audio_codec: "wav",
    });
    const wav = Buffer.from(speech.audios[0], "base64");
    if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE")
      throw Error();
    const job = (
      await api(jobs, {
        src_lang: "en-IN",
        target_langs: [lang],
        export_options: ["audio"],
        voice_cloning: false,
        voice_id: "ishita",
        num_speakers: 1,
        editor_flow: false,
        job_name: "SaathSet weekly recap",
      })
    ).data;
    const id = job.job_id;
    if (typeof id !== "string" || !/^[-\w]{1,150}$/.test(id)) throw Error();
    const upload = await fetch(signedUrl(job.upload_url), {
      method: "PUT",
      headers: { "Content-Type": "audio/wav", "x-ms-blob-type": "BlockBlob" },
      body: new Uint8Array(wav),
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!upload.ok) throw Error();
    await api(`${jobs}/${id}/start`, {});
    return reply({ id, ticket: sign(id) });
  } catch {
    return reply({ error: "Studio unavailable" }, 502);
  }
}
