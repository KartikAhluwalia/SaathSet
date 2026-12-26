import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { interpret } from "../workout/commands";
import { type Action, type Session, setCount } from "../workout/session";
import Planner from "./planner";

export type CommandProps = {
  session: Session;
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
}: CommandProps & { quiet: () => void }) {
  const [phase, setPhase] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [draft, setDraft] = useState<string | null>(null);
  const canPlan = session.completed.length < (session.target ?? setCount);
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function submit(blob: Blob, signal: AbortSignal) {
    if (signal.aborted) return;
    setPhase("sending");
    try {
      const response = await fetch("/api/command", { method: "POST", body: blob, signal });
      if (!response.ok) {
        setMessage(
          response.status === 429
            ? "Voice limit reached. Use the buttons for now."
            : "Voice unavailable. Use the buttons or try again.",
        );
        return;
      }
      const { transcript } = await response.json();
      if (signal.aborted) return;
      const command = interpret(transcript, session);
      if (command === "log" || command === "swap" || command === "undo") dispatch(command);
      else if (command === "unknown" && transcript && canPlan) {
        setMessage(
          `I heard “${transcript}”. No set logged. Try “set done” or review your check-in below.`,
        );
        if (draft === null) setDraft(transcript);
      } else setMessage((transcript ? `Heard “${transcript}”. ` : "") + hints[command]);
    } catch {
      if (!signal.aborted) setMessage("Couldn’t hear that. Try again or use the buttons.");
    } finally {
      if (!signal.aborted) setPhase("idle");
    }
  }

  async function start() {
    quiet();
    setMessage("");
    setPhase("asking");
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    let stream: MediaStream | undefined;
    const release = () => {
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) {
        release();
        return;
      }
      const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw new Error("unsupported format");
      const mic = new MediaRecorder(stream, { mimeType });
      recorder.current = mic;
      const chunks: Blob[] = [];
      mic.ondataavailable = (e) => chunks.push(e.data);
      const stop = () => {
        if (mic.state === "recording") mic.stop();
        release();
      };
      const timer = window.setTimeout(stop, 5000);
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          stop();
        },
        { once: true },
      );
      mic.onerror = () => {
        controller.abort();
        setMessage("Recording failed. Try again or use the buttons.");
        setPhase("idle");
      };
      mic.onstop = () => {
        clearTimeout(timer);
        release();
        if (signal.aborted) return;
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size) void submit(blob, signal);
        else {
          setMessage("No audio captured. Try again.");
          setPhase("idle");
        }
      };
      mic.start();
      setPhase("recording");
    } catch {
      release();
      if (signal.aborted) return;
      controller.abort();
      setMessage("Mic unavailable. Check browser permissions or use the buttons.");
      setPhase("idle");
    }
  }
  function cancel() {
    pending.current?.abort();
    setPhase("idle");
  }
  const recording = phase === "recording";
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
              <button type="button" onClick={() => recorder.current?.stop()}>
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
