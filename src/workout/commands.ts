import { type Session, setCount } from "./session";

// Accept one clear instruction. A destination is never a blind toggle.
export function interpret(text: string, session: Session) {
  const phrase = text
    .toLowerCase()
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
    /^(log (my |a |the )?set|set (is )?(done|complete|completed)|i (finished|completed) (my |the )?set|set ho gaya)$/.test(
      phrase,
    )
  ) {
    return completed.length === setCount ? "complete" : "log";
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
  if (completed.length === setCount) return "complete";
  return active === (floor ? "floor" : "bench") ? "unchanged" : "swap";
}
