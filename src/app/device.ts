import { type CoachLanguage, coachLanguages, type Tone, tones } from "../workout/cues";
import { themeKey } from "./theme";

export const guestKeys = {
  training: "saathset.training.v1",
  profile: "saathset.profile.v1",
  kitchen: "saathset.guest.kitchen.v1",
  city: "saathset.city",
  welcome: "saathset.welcome.v1",
  coach: "saathset.guest.coach.v1",
};
export const storageFailure = "saathset-storage-error";
export function storeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (error) {
    window.dispatchEvent(new Event(storageFailure));
    throw error;
  }
}
export function writable() {
  const key = "saathset.storage-test";
  try {
    localStorage.setItem(key, "1");
    const ok = localStorage.getItem(key) === "1";
    localStorage.removeItem(key);
    return ok;
  } catch {
    return false;
  }
}
export function clearGuest() {
  const keys = new Set([...Object.values(guestKeys), themeKey]);
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && /^saathset\.(reflection|recap)\.v1\.guest\.\d{4}-\d\d-\d\d$/.test(k)) keys.add(k);
  }
  for (const key of keys) storeLocal(key, null);
}

export function guestCoach() {
  try {
    const data = JSON.parse(localStorage.getItem(guestKeys.coach) ?? "null");
    if (
      data &&
      typeof data.language === "string" &&
      Object.hasOwn(coachLanguages, data.language) &&
      typeof data.tone === "string" &&
      Object.hasOwn(tones, data.tone)
    )
      return { language: data.language as CoachLanguage, tone: data.tone as Tone };
  } catch {
    /* Use profile defaults. */
  }
  return null;
}
export function rememberCoach(language: CoachLanguage, tone: Tone) {
  try {
    storeLocal(guestKeys.coach, JSON.stringify({ language, tone }));
  } catch {
    /* The selection still works until navigation. */
  }
}
