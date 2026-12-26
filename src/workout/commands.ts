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
