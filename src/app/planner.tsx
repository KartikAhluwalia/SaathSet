import { useEffect, useRef, useState } from "react";
import { type Constraints, parseConstraints, suggest } from "../workout/plan";
import { exercises, setCount } from "../workout/session";
import type { CommandProps } from "./commands";
import { Processing } from "./feedback";

// Only shortcut a standalone check-in. Keep extra details for the planner.
function moodOnly(text: string) {
  const words = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");
  return /^(?:i(?: have|'ve|’ve) come (?:in )?(?:this evening|today) |i(?: am|'m|’m) |i )?feel(?:ing)? (?:a bit |really |very |so )?(?:low|down)(?: today| this evening| tonight)?$/.test(
    words,
  );
}

export default function Planner({
  session,
  dispatch,
  draft,
  close,
}: CommandProps & { draft: string; close: () => void }) {
  const [text, setText] = useState(draft.slice(0, 300));
  const [input, setInput] = useState<Constraints | null>(null);
  const [mood, setMood] = useState<"ask" | "short" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function preview() {
    if (moodOnly(text)) {
      setMood("ask");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!response.ok) {
        setError(
          response.status === 422
            ? "I’m not sure what to change. You can say “I have five minutes” or “the bench is busy”."
            : response.status === 429
              ? "Request limit reached. Try again later."
              : "Planner unavailable. Your workout is unchanged.",
        );
        return;
      }
      const data = await response.json();
      if (data?.clarify === "mood") {
        setMood("ask");
        return;
      }
      const next = parseConstraints(data);
      if (!next) throw new Error();
      setInput(next);
    } catch {
      if (!controller.signal.aborted)
        setError("Couldn’t read that check-in. Your workout is unchanged.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const plan =
    mood === "short"
      ? { remaining: 1, active: session.active, target: session.completed.length + 1 }
      : input && suggest(session, input);
  const changed =
    plan && (plan.target !== (session.target ?? setCount) || plan.active !== session.active);
  return (
    <div className="planner">
      <label htmlFor="checkin">How’s today looking?</label>
      <textarea
        id="checkin"
        maxLength={300}
        rows={2}
        disabled={busy}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMood(null);
          setInput(null);
          setError("");
        }}
        placeholder="I have 15 minutes, I’m tired and the bench is busy."
      />
      {mood === "ask" ? (
        <div aria-live="polite">
          <strong>I’m sorry you’re feeling low.</strong>
          <p>Would a shorter session help? We can leave things as they are, too.</p>
        </div>
      ) : mood === "short" ? (
        <div aria-live="polite">
          <strong>
            1 {session.completed.length ? "more set" : "set"} · {exercises[session.active]}
          </strong>
          <p>
            {!changed
              ? "You already have one set left."
              : session.completed.length
                ? "Your earlier sets stay in the log."
                : "That’s the whole session for today, if you’d like."}
          </p>
        </div>
      ) : input && plan ? (
        <div aria-live="polite">
          <p>
            {[
              input.minutes && `${input.minutes} min`,
              input.energy === "low"
                ? "Low energy"
                : input.energy === "usual"
                  ? "Usual energy"
                  : "",
              input.equipment === "floor"
                ? "Floor"
                : input.equipment === "bench"
                  ? "Bench"
                  : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <strong>
            {plan.remaining} more {plan.remaining === 1 ? "set" : "sets"} ·{" "}
            {exercises[plan.active]}
          </strong>
          <p>
            {changed
              ? `${session.completed.length ? "Your logged sets stay. " : ""}${input.energy === "low" ? "Let’s make this a lighter day." : plan.target < (session.target ?? setCount) ? "A shorter session for the time you have." : "Same number of sets, different equipment."}`
              : "Your current plan already fits."}
          </p>
        </div>
      ) : (
        <p>
          {moodOnly(text)
            ? "This preview skips the AI request."
            : "Preview sends this text to Sarvam 105B. Your set log stays here."}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div>
        {mood === "ask" ? (
          <button type="button" onClick={() => setMood("short")}>
            Preview one set
          </button>
        ) : !plan ? (
          <button type="button" disabled={busy || !text.trim()} onClick={preview}>
            {busy ? <Processing text="Preparing your workout…" /> : "Preview plan"}
          </button>
        ) : (
          changed && (
            <button
              type="button"
              onClick={() => {
                dispatch({ active: plan.active, target: plan.target });
                close();
              }}
            >
              Apply plan
            </button>
          )
        )}
        <button type="button" onClick={close}>
          Keep current plan
        </button>
      </div>
    </div>
  );
}
