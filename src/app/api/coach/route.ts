import {
  type Cue,
  cues,
  type Language,
  languages,
  type Tone,
  tones,
} from "../../../workout/cues";

// Only predefined combinations can reach Bulbul. Reuse the result
// and any in-flight request for the lifetime of this server process.
const clips = new Map<string, Promise<string>>();
const endpoint = "https://api.sarvam.ai/text-to-speech";

const voices = {
  buddy: { speaker: "shubh", pace: 1.04 },
  calm: { speaker: "kavya", pace: 0.93 },
} satisfies Record<Tone, { speaker: string; pace: number }>;

async function synthesise(
  text: string,
  language: Language,
  style: Tone,
  key: string,
): Promise<string> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": key },
    body: JSON.stringify({
      text,
      language_code: language,
      model: "bulbul:v3",
      ...voices[style],
      output_audio_codec: "wav",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    console.warn("Bulbul request failed with HTTP", response.status);
    throw new Error("Speech unavailable");
  }
  const audio = (await response.json())?.audios?.[0];
  if (typeof audio !== "string" || !audio.startsWith("UklGR")) throw new Error("Missing WAV");
  return audio;
}

export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  const cue = params.get("cue");
  const lang = params.get("lang");
  const tone = params.get("tone") ?? "buddy";
  if (
    !cue ||
    !lang ||
    !Object.hasOwn(tones, tone) ||
    !Object.hasOwn(cues.buddy, cue) ||
    !Object.hasOwn(languages, lang)
  ) {
    return new Response(null, { status: 400 });
  }
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  const id = `${tone}/${cue}/${lang}`;
  let clip = clips.get(id);
  if (!clip) {
    const language = lang as Language;
    const style = tone as Tone;
    clip = synthesise(cues[style][cue as Cue][language], language, style, key).catch(
      (error) => {
        clips.delete(id);
        throw error;
      },
    );
    clips.set(id, clip);
  }
  try {
    return Response.json({ audio: await clip });
  } catch {
    return new Response(null, { status: 502 });
  }
}
