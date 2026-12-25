"use client";

import { ChevronDown, Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Cue, cues, type Language, languages } from "../workout/cues";

function Listen({ cue, language }: { cue: Cue; language: Language }) {
  const [status, setStatus] = useState<"idle" | "loading" | "playing">("idle");
  const [error, setError] = useState("");
  const player = useRef<HTMLAudioElement | null>(null);
  const pending = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    if (player.current) {
      player.current.pause();
      player.current.currentTime = 0;
    }
  }, []);
  useEffect(() => stop, [stop]);

  async function toggle() {
    if (status !== "idle") {
      stop();
      setStatus("idle");
      return;
    }
    setError("");
    const controller = new AbortController();
    pending.current = controller;
    try {
      if (!player.current) {
        setStatus("loading");
        const response = await fetch(`/api/coach?cue=${cue}&lang=${language}`, {
          method: "POST",
          signal: controller.signal,
        });
        if (!response.ok) {
          setError(
            response.status === 503
              ? "Voice needs a Sarvam key on the server."
              : "Voice is unavailable. Try again shortly.",
          );
          setStatus("idle");
          return;
        }
        const { audio } = await response.json();
        if (controller.signal.aborted) return;
        player.current = new Audio(`data:audio/wav;base64,${audio}`);
        player.current.onended = () => setStatus("idle");
      }
      setStatus("playing");
      await player.current.play();
    } catch {
      if (controller.signal.aborted) return;
      setError("Couldn't play the cue. Tap Listen to retry.");
      setStatus("idle");
    }
  }
  return (
    <>
      <button type="button" onClick={toggle}>
        {status === "idle" ? <Volume2 size={18} /> : <Square size={15} fill="currentColor" />}
        {status === "idle" ? "Listen" : status === "loading" ? "Cancel" : "Stop"}
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

export default function Coach({ cue }: { cue: Cue }) {
  const [language, setLanguage] = useState<Language>("en-IN");
  return (
    <div className="coach">
      <p className="encouragement" lang={language} role="status">
        {cues[cue][language]}
      </p>
      <div className="voice">
        <Listen key={cue + language} cue={cue} language={language} />
        <label>
          <select
            aria-label="Coach language"
            value={language}
            onChange={(event) => setLanguage(event.target.value as Language)}
          >
            {Object.entries(languages).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>
    </div>
  );
}
