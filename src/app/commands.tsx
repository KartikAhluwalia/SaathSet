import { Mic, Square } from "lucide-react";
import { useState } from "react";
import { interpret } from "../workout/commands";
import { type Action, type Session, setCount } from "../workout/session";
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
  const canPlan = session.completed.length < (session.target ?? setCount);
  const { phase, start, send, cancel, recording, message, setMessage } = useRecorder(
    quiet,
    (transcript) => {
      const command = interpret(transcript, session);
      if (command === "log" || command === "swap" || command === "undo") dispatch(command);
      else if (command === "unknown" && transcript && canPlan) {
        setMessage(
          `I heard “${transcript}”. No set logged. Try “set done” or review your check-in below.`,
        );
        if (draft === null) setDraft(transcript);
      } else setMessage((transcript ? `Heard “${transcript}”. ` : "") + hints[command]);
    },
  );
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
            {recording ? (
              <button type="button" onClick={send}>
                <Square size={14} fill="currentColor" />
                Send now
              </button>
            ) : (
              <span>{phase === "asking" ? "Waiting for mic…" : "Listening back…"}</span>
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
        <p aria-live="polite">
          {message ||
            (recording
              ? "Listening… Sends automatically after 5 seconds."
              : "Try “bench busy” or “set done”. Sends up to 5s of audio to Sarvam.")}
        </p>
      </div>
      {draft !== null && (
        <fieldset className="plan-draft" disabled={phase !== "idle"}>
          <Planner
            key={draft}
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
