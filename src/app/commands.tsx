import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { interpret, isCheckIn } from "../workout/commands";
import { type Action, type Session, setCount } from "../workout/session";
import { Recording } from "./feedback";
import Planner from "./planner";
import { useRecorder } from "./use-recorder";

export type CommandProps = {
  session: Session;
  checkIn?: boolean;
  dispatch: (action: Action) => void;
};

const hints = {
  empty: "There’s no set to undo yet.",
  complete: "Workout complete. Say “undo last set” to correct the log.",
  unchanged: "You’re already using that equipment.",
  unknown: "Try “bench busy”, “back to bench”, “set done” or “undo last set”.",
};

export default function Commands({
  session,
  dispatch,
  quiet,
  checkIn,
}: CommandProps & { quiet: () => void }) {
  const [draft, setDraft] = useState<string | null>(checkIn ? "" : null);
  const [capture, setCapture] = useState(0);
  const planner = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (capture) planner.current?.scrollIntoView({ block: "nearest" });
  }, [capture]);
  const canPlan = session.completed.length < (session.target ?? setCount);
  const mic = useRecorder(quiet, (transcript) => {
    const command = interpret(transcript, session);
    if (command === "log" || command === "swap" || command === "undo") dispatch(command);
    else if (command === "unknown" && canPlan && isCheckIn(transcript)) {
      setDraft(transcript);
      // Reset the previous preview even when a repeated recording has identical text.
      setCapture((previous) => previous + 1);
      setMessage("Check-in captured. Preview your adapted workout below.");
    } else setMessage((transcript ? `Heard “${transcript}”. ` : "") + hints[command]);
  });
  const { phase, start, send, cancel, recording, message, setMessage } = mic;
  return (
    <>
      <div className="commands">
        {phase === "idle" ? (
          <button type="button" onClick={start}>
            <Mic size={18} />
            Voice command
          </button>
        ) : (
          <>
            {recording && (
              <button type="button" onClick={send}>
                <Square size={14} fill="currentColor" />
                Send now
              </button>
            )}
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          </>
        )}
        {draft === null && canPlan && phase === "idle" && (
          <button
            type="button"
            onClick={() => {
              quiet();
              setDraft("");
            }}
          >
            Adjust plan
          </button>
        )}
        <Recording mic={mic} />
        <p aria-live="polite">
          {message ||
            (recording
              ? "Sends automatically after 5 seconds."
              : "Try “bench busy” or “set done”. Sends up to 5s of audio to Sarvam.")}
        </p>
      </div>
      {draft !== null && (
        <fieldset ref={planner} className="plan-draft" disabled={phase !== "idle"}>
          <Planner
            key={capture}
            session={session}
            dispatch={dispatch}
            draft={draft}
            close={() => {
              setDraft(null);
              setMessage("");
            }}
          />
        </fieldset>
      )}
    </>
  );
}
