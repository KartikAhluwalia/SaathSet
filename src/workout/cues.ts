import { setCount } from "./session";

export const languages = { "en-IN": "English", "hi-IN": "Hindi", "kn-IN": "Kannada" } as const;
export type Language = keyof typeof languages;

export const cues = {
  start: {
    "en-IN": "Start with one set. See how you feel.",
    "hi-IN": "एक सेट से शुरू करें। फिर देखें कैसा लग रहा है।",
    "kn-IN": "ಒಂದು ಸೆಟ್ ಮಾಡಿ ನೋಡಿ. ಹೇಗನಿಸುತ್ತದೆ?",
  },
  first: {
    "en-IN": "First set done. Take a breather.",
    "hi-IN": "पहला सेट हो गया। थोड़ा आराम करें।",
    "kn-IN": "ಮೊದಲ ಸೆಟ್ ಆಯಿತು. ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
  },
  swap: {
    "en-IN": "Bench or floor, your first set counts.",
    "hi-IN": "बेंच हो या फ़र्श, आपका पहला सेट पूरा हो चुका है।",
    "kn-IN": "ಬೆಂಚ್ ಆಗಲಿ, ನೆಲವಾಗಲಿ, ಮೊದಲ ಸೆಟ್ ಮುಗಿದಿದೆ.",
  },
  last: {
    "en-IN": "One left, whenever you’re ready.",
    "hi-IN": "बस एक सेट बाकी है। जब तैयार हों, शुरू करें।",
    "kn-IN": "ಇನ್ನೊಂದು ಸೆಟ್ ಬಾಕಿ ಇದೆ. ಸಿದ್ಧರಾದಾಗ ಪ್ರಾರಂಭಿಸಿ.",
  },
  done: {
    "en-IN": "All three sets done. Take a moment.",
    "hi-IN": "तीनों सेट पूरे हो गए। अब थोड़ा आराम करें।",
    "kn-IN": "ಮೂರೂ ಸೆಟ್ ಮುಗಿದಿವೆ. ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
  },
} satisfies Record<string, Record<Language, string>>;

export type Cue = keyof typeof cues;

export function workoutCue(count: number, swapped: boolean): Cue {
  if (count >= setCount) return "done";
  if (count === 0) return "start";
  if (count === 1) return swapped ? "swap" : "first";
  return "last";
}
