import {
  type CoachLanguage,
  type Cue,
  coachLanguages,
  cues,
  scripted,
  type Tone,
  tones,
} from "../../../workout/cues";
import { quota } from "../quota";

// Only predefined combinations can reach Bulbul. Reuse the result
// and any in-flight request for the lifetime of this server process.
const clips = new Map<string, Promise<{ audio: string; caption?: string }>>();
const endpoint = "https://api.sarvam.ai/text-to-speech";

const voices = {
  buddy: { speaker: "shubh", pace: 1.04 },
  calm: { speaker: "kavya", pace: 0.93 },
} satisfies Record<Tone, { speaker: string; pace: number }>;

async function synthesise(
  text: string,
  language: CoachLanguage,
  style: Tone,
  key: string,
): Promise<string> {
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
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

async function renderClip(cue: Cue, language: CoachLanguage, style: Tone, key: string) {
  const line = cues[style][cue];
  if (scripted(language))
    return { audio: await synthesise(line[language], language, style, key) };
  const response = await fetch("https://api.sarvam.ai/translate", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", "api-subscription-key": key },
    body: JSON.stringify({
      input: line["en-IN"],
      source_language_code: "en-IN",
      target_language_code: language,
      model: "mayura:v1",
      mode: "modern-colloquial",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error("Translation unavailable");
  const caption = (await response.json())?.translated_text;
  if (
    typeof caption !== "string" ||
    !caption.trim() ||
    caption.length > 600 ||
    caption.trim() === line["en-IN"]
  )
    throw Error("Missing translation");
  return { caption, audio: await synthesise(caption, language, style, key) };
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
    !Object.hasOwn(coachLanguages, lang)
  ) {
    return new Response(null, { status: 400 });
  }
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  const id = `${tone}/${cue}/${lang}`;
  if (!clips.has(id)) {
    const blocked = await quota(request, "cue");
    if (blocked) return blocked;
  }
  // Recheck after the asynchronous quota call to share concurrent renders.
  let clip = clips.get(id);
  if (!clip) {
    const language = lang as CoachLanguage;
    const style = tone as Tone;
    clip = renderClip(cue as Cue, language, style, key).catch((error) => {
      clips.delete(id);
      throw error;
    });
    clips.set(id, clip);
  }
  try {
    return Response.json(await clip);
  } catch {
    return new Response(null, { status: 502 });
  }
}
