import { quota } from "../quota";

const maxBytes = 512 * 1024;

export async function POST(request: Request) {
  const mime = request.headers.get("content-type")?.split(";")[0];
  const length = Number(request.headers.get("content-length"));
  const format = mime?.match(/^audio\/(webm|mp4|ogg|wav)$/)?.[1];
  if (!format || !mime) return new Response(null, { status: 415 });
  if (!Number.isInteger(length) || length <= 0 || length > maxBytes)
    return new Response(null, { status: 413 });
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  const audio = await request.blob();
  if (!audio.size || audio.size !== length || audio.size > maxBytes)
    return new Response(null, { status: 413 });
  const blocked = await quota(request, "command");
  if (blocked) return blocked;
  const data = new FormData();
  data.set("file", audio, `command.${format}`);
  data.set("model", "saaras:v4");
  data.set("language_code", "unknown");
  data.set("mode", "translate");
  try {
    const result = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      redirect: "error",
      headers: { "api-subscription-key": key },
      body: data,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      cache: "no-store",
    });
    if (!result.ok) return new Response(null, { status: result.status === 429 ? 429 : 502 });
    const { transcript } = await result.json();
    if (typeof transcript !== "string") return new Response(null, { status: 502 });
    return Response.json(
      { transcript: transcript.trim() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 502 });
  }
}
