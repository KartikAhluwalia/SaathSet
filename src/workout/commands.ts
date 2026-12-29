import { type Session, setCount } from "./session";

// Accept one clear instruction. A destination is never a blind toggle.
export function interpret(text: string, session: Session) {
  const phrase = text
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.,!।]+$/u, "")
    .trim()
    .replace(/^(please |bhai |hey coach )/, "")
    .replace(/ please$/, "")
    .replace(/\s+/g, " ");
  const { active, completed } = session;
  if (
    /^(undo|undo (my |the )?last set|remove (the )?last set|pichla set hata do)$/.test(phrase)
  ) {
    return completed.length ? "undo" : "empty";
  }
  if (
    /^(log (my |a |the )?set|(the |my |this )?set( is| has been|'s)? (done|complete|completed|finished)|i( have|'ve)? (just )?(finished|completed) (my |the |this |a )?set|set (complete )?ho gaya( hai)?|सेट (पूरा |कम्प्लीट |कंप्लीट )?हो गया( है)?)$/.test(
      phrase,
    )
  ) {
    return completed.length === (session.target ?? setCount) ? "complete" : "log";
  }
  const floor =
    /^((the )?bench (is )?(busy|occupied|taken|in use|not available)( hai)?|bench khali nahi hai|(switch|move|go) (me )?to (the )?floor( press)?|floor press)$/.test(
      phrase,
    );
  const bench =
    /^((the )?bench (is )?(free|available|khali)( hai)?|(switch|move|go) (me )?(back )?to (the )?bench( press)?|back to (the )?bench|bench press)$/.test(
      phrase,
    );
  if (!floor && !bench) return "unknown";
  if (completed.length === (session.target ?? setCount)) return "complete";
  return active === (floor ? "floor" : "bench") ? "unchanged" : "swap";
}

// Run only after exact exercise commands. These hints route speech to the
// editable planner. Only Preview plan can request an interpretation.
const planningHints = [
  /\b(tired|exhausted|fatigued?|weary|drained|sleepy|energy|sore|worn out|burnt out|lighter|easier|take it easy|rest day)\b/i,
  /\b(mood|sad|stressed|anxious|overwhelmed|motivation|unmotivated|motivated|demotivated|upset|feel(?:ing)? (?:a (?:little|bit) |really |very |so )?(?:low|down|good|great|off)|not feeling (?:it|well)|don't feel like)\b/i,
  /(?:\b|\d)(?:mins?|minutes?|hours?|hrs?|time|shorter|quick workout|in a hurry|running late|waqt|vakt|samay)\b/i,
  /\b(bench|benches|equipment|dumbbells?|weights?|machines?|barbells?|bodyweight|floor press|gym|at home|no gear|ghar pe|ghar par)\b/i,
  /\b(thak\w*|taakat|takat|udaas|udas|mann? (?:nahi|nahin|ni)|josh|susti|neend|kamzor|halka|halki)\b/i,
  /थक|थाक|ऊर्जा|ताकत|कमज़?ोर|सुस्त|नींद|मूड|उदास|तनाव|मन नहीं|मिनट|घंट|समय|वक्त|वक़्त|जल्दी|बेंच|बैंच|डंबल|डम्बल|जिम|उपकरण|वज़?न|घर पर|हल्का/u,
];

export function isCheckIn(text: string) {
  const normalized = text.trim().replace(/’/g, "'").replace(/\s+/g, " ");
  return planningHints.some((pattern) => pattern.test(normalized));
}
