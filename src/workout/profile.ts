import { type CoachLanguage, coachLanguages, type Tone, tones } from "./cues";
export const goals = [
  "Build strength",
  "Build muscle",
  "Stay active",
  "Build endurance",
] as const;
export type Preferences = { language: CoachLanguage; tone: Tone };
export type Profile = Preferences & {
  goal: (typeof goals)[number];
  days: number;
  minutes: number;
  name: string;
};
function within(value: unknown, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}
export function readFields(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const p: Partial<Profile> = {};
  if (typeof r.name === "string" && r.name.trim() && r.name.length <= 32)
    p.name = r.name.trim();
  if (within(r.days, 7)) p.days = r.days as number;
  if (within(r.minutes, 240)) p.minutes = r.minutes as number;
  const goal = goals.find((g) => g === r.goal);
  if (goal) p.goal = goal;
  if (typeof r.language === "string" && Object.hasOwn(coachLanguages, r.language))
    p.language = r.language as CoachLanguage;
  if (typeof r.tone === "string" && Object.hasOwn(tones, r.tone)) p.tone = r.tone as Tone;
  return Object.keys(p).length ? p : null;
}
export function readProfile(raw: unknown): Profile | null {
  const p = readFields(raw);
  if (!p?.days || !p.minutes || !p.goal || !p.language || !p.tone) return null;
  return {
    name: p.name ?? "",
    goal: p.goal,
    minutes: p.minutes,
    days: p.days,
    language: p.language,
    tone: p.tone,
  };
}
