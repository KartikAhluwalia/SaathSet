import { type Session, setCount } from "./session";

export const languages = { "en-IN": "English", "hi-IN": "Hindi", "kn-IN": "Kannada" } as const;
export type Language = keyof typeof languages;
export const tones = { buddy: "Buddy", calm: "Calm" } as const;
export type Tone = keyof typeof tones;

function line(english: string, hindi: string, kannada: string) {
  return { "en-IN": english, "hi-IN": hindi, "kn-IN": kannada };
}

const cameraLines = {
  halfway: line(
    "Halfway there. Take your time.",
    "आधे हो गए। आराम से करें।",
    "ಅರ್ಧ ಆಯಿತು. ನಿಧಾನವಾಗಿ ಮಾಡಿ.",
  ),
  twoMore: line(
    "Two left, whenever you're ready.",
    "बस दो बाकी हैं। जब तैयार हों, तब करें।",
    "ಇನ್ನೆರಡು ಬಾಕಿ. ಸಿದ್ಧರಾದಾಗ ಮಾಡಿ.",
  ),
  targetMet: line(
    "That's your target. Take a breather and check the count.",
    "लक्ष्य पूरा हो गया। थोड़ा आराम करें और गिनती देख लें।",
    "ಗುರಿ ತಲುಪಿದ್ದೀರಿ. ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಂಡು ಎಣಿಕೆ ಪರಿಶೀಲಿಸಿ.",
  ),
  frame: line(
    "Move into view so I can see the movement.",
    "कैमरे के सामने आएँ ताकि आपकी हरकत दिखे।",
    "ಚಲನೆ ಕಾಣುವಂತೆ ಕ್ಯಾಮೆರಾ ಮುಂದೆ ಬನ್ನಿ.",
  ),
  ready: line(
    "Pause at your starting position.",
    "शुरुआत की स्थिति में थोड़ा रुकें।",
    "ಆರಂಭದ ಸ್ಥಿತಿಯಲ್ಲಿ ಸ್ವಲ್ಪ ನಿಲ್ಲಿ.",
  ),
  track: line(
    "I'm counting. Take your time.",
    "मैं गिन रहा हूँ। आराम से करें।",
    "ನಾನು ಎಣಿಸುತ್ತಿದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಮಾಡಿ.",
  ),
  return: line("Return when you’re ready.", "तैयार हों तो वापस आएँ।", "ಸಿದ್ಧರಾದಾಗ ಹಿಂದಿರುಗಿ."),
  rep: line("Rep counted.", "एक और गिन लिया।", "ಒಂದು ಎಣಿಸಲಾಗಿದೆ."),
};
const buddy = {
  ...cameraLines,
  shortDone: line(
    "We made it fit your day. Nice work showing up.",
    "आज जितना वक़्त था, उसमें कर लिया। अच्छा लगा साथ में।",
    "ಇವತ್ತು ಸಿಕ್ಕ ಸಮಯದಲ್ಲಿ ಮಾಡಿದೆವು. ಚೆನ್ನಾಗಿತ್ತು!",
  ),
  shortBench: line(
    "Just one on the bench, whenever you’re ready.",
    "बस एक सेट बेंच पर। जब मन हो, शुरू करते हैं।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದೇ ಸೆಟ್. ರೆಡಿ ಆದಾಗ ಶುರು ಮಾಡೋಣ.",
  ),
  shortFloor: line(
    "Let’s keep it simple. One on the floor, then we’re done.",
    "चलो, आज आसान रखते हैं। फ़्लोर पर बस एक सेट और।",
    "ನೆಲದ ಮೇಲೆ ಒಂದೇ ಸೆಟ್. ಅಷ್ಟೇ ಸಾಕು.",
  ),

  start: line(
    "You take the dumbbells. I’ll keep track. First set on the bench.",
    "डम्बल तुम्हारे, हिसाब मेरा। पहला सेट बेंच पर करते हैं।",
    "ಡಂಬೆಲ್ ನೀನು ನೋಡ್ಕೋ, ಸೆಟ್ ಲೆಕ್ಕ ನನ್ನದು. ಮೊದಲು ಬೆಂಚ್ ಮೇಲೆ ಶುರು ಮಾಡೋಣ.",
  ),
  floorStart: line(
    "No bench? We can skip the queue. Let’s start on the floor.",
    "बेंच खाली नहीं है? लाइन में क्यों लगें? फ़्लोर से शुरू करते हैं।",
    "ಬೆಂಚ್ ಖಾಲಿ ಇಲ್ವಾ? ಕಾಯೋದು ಯಾಕೆ? ನೆಲದ ಮೇಲೆ ಶುರು ಮಾಡೋಣ.",
  ),
  first: line(
    "Hey, that’s one already. Take your time. We’ll start the next one together.",
    "अच्छा लगा तुम्हें आज यहाँ देखकर। एक सेट हो गया, अब थोड़ा आराम कर लो।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು ಸೆಟ್ ಆಯ್ತು. ಸ್ವಲ್ಪ ಸುಧಾರಿಸ್ಕೋ, ನಾನು ಇಲ್ಲೇ ಇದ್ದೀನಿ.",
  ),
  floorFirst: line(
    "One on the floor already. Good thing we didn’t wait for that bench.",
    "देखा? बेंच का इंतज़ार किए बिना ही एक सेट हो गया।",
    "ನೋಡಿದಿಯಾ? ಬೆಂಚ್‌ಗೆ ಕಾಯದೆ ಒಂದು ಸೆಟ್ ಮುಗಿಸಿಬಿಟ್ವಿ.",
  ),
  swap: line(
    "No worries, we’ve got options. I saved your first set. Let’s take the next one to the floor.",
    "अरे, कोई बात नहीं। पहला सेट तो अपना हो गया ना? चलो, दूसरा फ़्लोर पर साथ करते हैं।",
    "ಬೆಂಚ್ ಸಿಗಲಿಲ್ವಾ? ಪರವಾಗಿಲ್ಲ. ಒಂದು ಆಯ್ತು, ಎರಡನೇ ಸೆಟ್ ನೆಲದ ಮೇಲೆ ಮಾಡೋಣ.",
  ),
  back: line(
    "The bench is free! Your floor set counts. We’re on set two.",
    "बेंच मिल गई! फ़्लोर वाला सेट गिन लिया है। अब दूसरा करते हैं।",
    "ಬೆಂಚ್ ಸಿಕ್ತು! ನೆಲದ ಮೇಲೆ ಮಾಡಿದ್ದೂ ಲೆಕ್ಕಕ್ಕಿದೆ. ಈಗ ಎರಡನೇ ಸೆಟ್.",
  ),
  lastBench: line(
    "Two down. Catch your breath. One more and the dumbbells can clock out.",
    "बेंच पर दो हो गए। थोड़ा आराम, फिर डम्बल से आज की आख़िरी मुलाक़ात।",
    "ಬೆಂಚ್ ಮೇಲೆ ಎರಡು ಆಯ್ತು. ಸ್ವಲ್ಪ ವಿರಾಮ ತಗೋ. ಡಂಬೆಲ್ ಜೊತೆ ಇನ್ನೊಂದೇ ಸೆಟ್.",
  ),
  lastFloor: line(
    "Two sets on the floor. Looks like we found our spot. One to go.",
    "फ़्लोर पर दो हो गए। अपनी जगह तो मिल गई! बस एक और।",
    "ನೆಲದ ಮೇಲೆ ಎರಡು ಆಯ್ತು. ನಮ್ಮ ಜಾಗ ಸಿಕ್ಕೇಬಿಡ್ತು! ಇನ್ನೊಂದೇ ಸೆಟ್.",
  ),
  finishFloor: line(
    "We’ve got both bench sets. Let’s take the last one to the floor.",
    "बेंच वाले दोनों सेट लिख लिए। आख़िरी वाला फ़्लोर पर करते हैं।",
    "ಬೆಂಚ್ ಮೇಲಿನ ಎರಡೂ ಸೆಟ್ ಬರೆದಿಟ್ಟಿದ್ದೀನಿ. ಕೊನೆಯದು ನೆಲದ ಮೇಲೆ ಮಾಡೋಣ.",
  ),
  finishBench: line(
    "Look who got a bench for the last set! Those two floor sets are logged.",
    "आख़िरी सेट के लिए बेंच मिल ही गई! फ़्लोर वाले दोनों सेट गिन लिए हैं।",
    "ಕೊನೆಯ ಸೆಟ್‌ಗೆ ಬೆಂಚ್ ಸಿಕ್ಕೇಬಿಡ್ತು! ನೆಲದ ಮೇಲಿನ ಎರಡೂ ಸೆಟ್ ಲೆಕ್ಕದಲ್ಲಿವೆ.",
  ),
  splitFloor: line(
    "One of each! Let’s finish on the floor when you’re ready.",
    "एक बेंच पर, एक फ़्लोर पर। अब आख़िरी वाला फ़्लोर पर, जब मन हो।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು, ನೆಲದ ಮೇಲೆ ಒಂದು! ರೆಡಿ ಆದಾಗ ಕೊನೆಯದು ನೆಲದ ಮೇಲೆ ಮಾಡೋಣ.",
  ),
  splitBench: line(
    "One of each! The bench gets the last set. No rush.",
    "एक बेंच पर, एक फ़्लोर पर। आख़िरी सेट बेंच के नाम। आराम से।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು, ನೆಲದ ಮೇಲೆ ಒಂದು! ಕೊನೆಯದು ಬೆಂಚ್ ಮೇಲೆ. ಅವಸರ ಇಲ್ಲ.",
  ),
  allBench: line(
    "Three on the bench. That’s a wrap. You can give those dumbbells back now.",
    "बेंच पर तीनों हो गए! चलो, अब डम्बल की भी छुट्टी।",
    "ಬೆಂಚ್ ಮೇಲೆ ಮೂರೂ ಆಯ್ತು! ಇವತ್ತಿಗೆ ಡಂಬೆಲ್‌ಗೂ ರಜೆ ಕೊಡೋಣ.",
  ),
  allFloor: line(
    "Three on the floor. Turns out we never needed that bench.",
    "फ़्लोर पर तीनों सेट हो गए। देखा, बेंच की ज़रूरत ही नहीं पड़ी!",
    "ನೆಲದ ಮೇಲೆ ಮೂರೂ ಸೆಟ್ ಆಯ್ತು. ನೋಡಿದಿಯಾ, ಬೆಂಚ್ ಬೇಕಾಗಲೇ ಇಲ್ಲ!",
  ),
  twoBench: line(
    "Two on the bench, one on the floor. You found a way to get all three in.",
    "दो बेंच पर, एक फ़्लोर पर। थोड़ा जुगाड़ किया और तीनों हो गए!",
    "ಬೆಂಚ್ ಮೇಲೆ ಎರಡು, ನೆಲದ ಮೇಲೆ ಒಂದು. ದಾರಿ ಹುಡುಕಿ ಮೂರನ್ನೂ ಮುಗಿಸಿಬಿಟ್ಟೆ!",
  ),
  twoFloor: line(
    "One on the bench, two on the floor. Good call changing the plan.",
    "एक बेंच पर, दो फ़्लोर पर। प्लान बदला, तीनों सेट हो गए। बढ़िया!",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು, ನೆಲದ ಮೇಲೆ ಎರಡು. ಪ್ಲಾನ್ ಬದಲಿಸಿದ್ದು ಒಳ್ಳೇದಾಯ್ತು!",
  ),
};

export type Cue = keyof typeof buddy;

const calm: Record<Cue, Record<Language, string>> = {
  ...cameraLines,
  shortDone: line(
    "That’s your shorter session complete.",
    "आज का छोटा सेशन पूरा हुआ।",
    "ಇಂದಿನ ಚಿಕ್ಕ ಸೆಷನ್ ಮುಗಿಯಿತು.",
  ),
  shortBench: line(
    "One set on the bench, at your pace.",
    "अपनी गति से बेंच पर एक सेट करें।",
    "ನಿಮ್ಮ ವೇಗದಲ್ಲಿ ಬೆಂಚ್ ಮೇಲೆ ಒಂದು ಸೆಟ್ ಮಾಡಿ.",
  ),
  shortFloor: line(
    "One set on the floor, at your pace.",
    "अपनी गति से फ़्लोर पर एक सेट करें।",
    "ನಿಮ್ಮ ವೇಗದಲ್ಲಿ ನೆಲದ ಮೇಲೆ ಒಂದು ಸೆಟ್ ಮಾಡಿ.",
  ),

  start: line(
    "Just the first set for now. Start on the bench at your pace.",
    "अभी बस पहले सेट पर ध्यान दें। बेंच पर अपनी गति से शुरू करें।",
    "ಮೊದಲ ಸೆಟ್ ಬಗ್ಗೆ ಮಾತ್ರ ಯೋಚಿಸಿ. ಬೆಂಚ್ ಮೇಲೆ ನಿಧಾನವಾಗಿ ಶುರು ಮಾಡಿ.",
  ),
  floorStart: line(
    "Take a moment to get settled. We’ll start on the floor.",
    "आराम से जगह बना लें। पहला सेट फ़्लोर पर करेंगे।",
    "ಆರಾಮವಾಗಿ ಜಾಗ ಮಾಡಿಕೊಳ್ಳಿ. ನೆಲದ ಮೇಲೆ ಶುರು ಮಾಡೋಣ.",
  ),
  first: line(
    "One set on the bench. Rest as long as you need.",
    "बेंच पर एक सेट पूरा हुआ। जितना चाहें आराम कर लें।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು ಸೆಟ್ ಮುಗಿಯಿತು. ಬೇಕಾದಷ್ಟು ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳಿ.",
  ),
  floorFirst: line(
    "Your first floor set is logged. Take a quiet moment.",
    "फ़्लोर पर पहला सेट हो गया। थोड़ा समय अपने लिए लें।",
    "ನೆಲದ ಮೇಲೆ ಮೊದಲ ಸೆಟ್ ಆಯಿತು. ಸ್ವಲ್ಪ ವಿರಾಮ ತೆಗೆದುಕೊಳ್ಳಿ.",
  ),
  swap: line(
    "Your first set is saved. We can do the second on the floor.",
    "पहला सेट दर्ज है। दूसरा फ़्लोर पर कर सकते हैं।",
    "ಮೊದಲ ಸೆಟ್ ದಾಖಲಾಯಿತು. ಎರಡನೆಯದನ್ನು ನೆಲದ ಮೇಲೆ ಮಾಡಬಹುದು.",
  ),
  back: line(
    "Your floor set is saved. Next is set two on the bench.",
    "फ़्लोर वाला सेट दर्ज है। अब दूसरा सेट बेंच पर है।",
    "ನೆಲದ ಮೇಲಿನ ಸೆಟ್ ದಾಖಲಾಯಿತು. ಎರಡನೆಯದು ಬೆಂಚ್ ಮೇಲೆ.",
  ),
  lastBench: line(
    "Two on the bench. Pause here before the last set.",
    "बेंच पर दो सेट पूरे हुए। आख़िरी सेट से पहले थोड़ा ठहरें।",
    "ಬೆಂಚ್ ಮೇಲೆ ಎರಡು ಸೆಟ್ ಆಯಿತು. ಕೊನೆಯ ಸೆಟ್‌ಗೆ ಮುನ್ನ ಸ್ವಲ್ಪ ವಿರಾಮ ತೆಗೆದುಕೊಳ್ಳಿ.",
  ),
  lastFloor: line(
    "Two floor sets done. One left, in your own time.",
    "फ़्लोर पर दो सेट हो गए। आख़िरी सेट अपनी सुविधा से करें।",
    "ನೆಲದ ಮೇಲೆ ಎರಡು ಸೆಟ್ ಆಯಿತು. ಕೊನೆಯದನ್ನು ನಿಮ್ಮ ಅನುಕೂಲಕ್ಕೆ ಮಾಡಿ.",
  ),
  finishFloor: line(
    "Both bench sets are saved. The last set is on the floor.",
    "बेंच पर दोनों सेट दर्ज हैं। आख़िरी सेट फ़्लोर पर है।",
    "ಬೆಂಚ್ ಮೇಲಿನ ಎರಡೂ ಸೆಟ್ ದಾಖಲಾಗಿವೆ. ಕೊನೆಯದು ನೆಲದ ಮೇಲೆ.",
  ),
  finishBench: line(
    "Both floor sets are saved. The last set is on the bench.",
    "फ़्लोर पर दोनों सेट दर्ज हैं। आख़िरी सेट बेंच पर है।",
    "ನೆಲದ ಮೇಲಿನ ಎರಡೂ ಸೆಟ್ ದಾಖಲಾಗಿವೆ. ಕೊನೆಯದು ಬೆಂಚ್ ಮೇಲೆ.",
  ),
  splitFloor: line(
    "One set of each. Finish on the floor when you’re ready.",
    "दोनों जगह एक एक सेट हुआ। तैयार हों तो आख़िरी सेट फ़्लोर पर करें।",
    "ಎರಡೂ ಕಡೆ ಒಂದೊಂದು ಸೆಟ್ ಆಯಿತು. ಸಿದ್ಧವಾದಾಗ ಕೊನೆಯದನ್ನು ನೆಲದ ಮೇಲೆ ಮಾಡಿ.",
  ),
  splitBench: line(
    "One set of each. Finish on the bench when you’re ready.",
    "दोनों जगह एक एक सेट हुआ। तैयार हों तो आख़िरी सेट बेंच पर करें।",
    "ಎರಡೂ ಕಡೆ ಒಂದೊಂದು ಸೆಟ್ ಆಯಿತು. ಸಿದ್ಧವಾದಾಗ ಕೊನೆಯದನ್ನು ಬೆಂಚ್ ಮೇಲೆ ಮಾಡಿ.",
  ),
  allBench: line(
    "All three on the bench. Take a moment to notice how you feel.",
    "बेंच पर तीनों सेट पूरे हुए। एक पल रुकें। अब कैसा लग रहा है?",
    "ಬೆಂಚ್ ಮೇಲೆ ಮೂರೂ ಸೆಟ್ ಮುಗಿದವು. ಈಗ ಹೇಗನಿಸುತ್ತಿದೆ ಎಂದು ಗಮನಿಸಿ.",
  ),
  allFloor: line(
    "Three on the floor. You made time for yourself today.",
    "फ़्लोर पर तीनों सेट पूरे हुए। आज आपने अपने लिए समय निकाला।",
    "ನೆಲದ ಮೇಲೆ ಮೂರೂ ಸೆಟ್ ಮುಗಿದವು. ಇಂದು ನಿಮಗಾಗಿ ಸಮಯ ಮಾಡಿಕೊಂಡಿರಿ.",
  ),
  twoBench: line(
    "Two on the bench and one on the floor. Your three sets are complete.",
    "दो बेंच पर और एक फ़्लोर पर। आपके तीनों सेट पूरे हुए।",
    "ಬೆಂಚ್ ಮೇಲೆ ಎರಡು, ನೆಲದ ಮೇಲೆ ಒಂದು. ನಿಮ್ಮ ಮೂರೂ ಸೆಟ್ ಮುಗಿದವು.",
  ),
  twoFloor: line(
    "One on the bench and two on the floor. You adapted and finished.",
    "एक बेंच पर और दो फ़्लोर पर। आपने तरीका बदला और तीनों सेट पूरे किए।",
    "ಬೆಂಚ್ ಮೇಲೆ ಒಂದು, ನೆಲದ ಮೇಲೆ ಎರಡು. ವಿಧಾನ ಬದಲಿಸಿ ಮೂರನ್ನೂ ಮುಗಿಸಿದಿರಿ.",
  ),
};
export const cues = { buddy, calm };

export function workoutCue({ active, completed, target = setCount }: Session): Cue {
  const count = completed.length;
  const floor = active === "floor";
  if (target < setCount && count === target) return "shortDone";
  if (target < setCount && target - count === 1) return floor ? "shortFloor" : "shortBench";
  if (count === 0) return floor ? "floorStart" : "start";
  if (count === 1) {
    if (completed[0] !== active) return floor ? "swap" : "back";
    return floor ? "floorFirst" : "first";
  }
  const floors = completed.filter((press) => press === "floor").length;
  if (count === setCount) {
    if (floors === 0) return "allBench";
    if (floors === setCount) return "allFloor";
    return floors === 1 ? "twoBench" : "twoFloor";
  }
  if (floors === 1) return floor ? "splitFloor" : "splitBench";
  if (completed[1] !== active) return floor ? "finishFloor" : "finishBench";
  return floor ? "lastFloor" : "lastBench";
}

// Extra choices are session-only. Stored profile defaults remain compatible with existing rows.
export const coachLanguages = {
  ...languages,
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
} as const;
export type CoachLanguage = keyof typeof coachLanguages;
export function scripted(code: CoachLanguage): code is Language {
  return Object.hasOwn(languages, code);
}
