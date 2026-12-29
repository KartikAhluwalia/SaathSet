import { useEffect, useRef, useState } from "react";
import { takeAudioFocus } from "./audio-focus";

type Phase = "idle" | "loading" | "playing";

async function loadClip(context: AudioContext, url: string, signal: AbortSignal) {
  const response = await fetch(url, { method: "POST", signal });
  if (response.status === 503) throw new Error("missing key");
  if (!response.ok) throw new Error("request failed");
  const { audio, caption } = await response.json();
  const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
  return {
    buffer: await context.decodeAudioData(bytes.buffer),
    caption: typeof caption === "string" ? caption : "",
  };
}

export function useVoice(url: string, count: number) {
  const [context, setContext] = useState<AudioContext | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [translation, setTranslation] = useState({ url: "", caption: "" });
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [repeat, setRepeat] = useState(0);
  const previous = useRef({ count, repeat });
  const current = useRef<AbortController | null>(null);
  const lastClip = useRef<{ url: string; buffer: AudioBuffer; caption: string } | null>(null);

  // Unlock audio directly in the tap handler, before waiting for Bulbul.
  function play() {
    try {
      const audio = context ?? new AudioContext();
      if (audio.state === "suspended") {
        // The effect checks for a running context before it spends an API call.
        void audio.resume().catch(() => setError("Audio paused. Tap replay to resume."));
      }
      if (context) setRepeat((n) => n + 1);
      else setContext(audio);
    } catch {
      setError("Audio is unavailable here. You can still follow the text.");
    }
  }

  useEffect(() => {
    return () => {
      if (context) void context.close().catch(() => {});
    };
  }, [context]);

  useEffect(() => {
    const undo = count < previous.current.count;
    const replay = repeat !== previous.current.repeat;
    previous.current = { count, repeat };
    setError("");
    setPhase("idle");
    // Correcting the log should never trigger another celebration.
    if (!context || undo) return;

    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    const relinquish = takeAudioFocus(() => {
      controller.abort();
      setPhase("idle");
    });
    signal.addEventListener("abort", relinquish, { once: true });
    let source: AudioBufferSourceNode | undefined;
    setPhase("loading");
    // Let a quick equipment change replace the previous cue before sending it.
    const timer = window.setTimeout(
      async () => {
        try {
          if (context.state !== "running") throw new Error("audio paused");
          const clip = lastClip.current;
          const { buffer, caption } =
            clip?.url === url ? clip : await loadClip(context, url, signal);
          if (signal.aborted) return;
          lastClip.current = { url, buffer, caption };
          setTranslation({ url, caption });
          source = context.createBufferSource();
          source.buffer = buffer;
          source.connect(context.destination);
          try {
            const meter = context.createAnalyser();
            meter.fftSize = 1024;
            source.connect(meter);
            setAnalyser(meter);
          } catch {
            setAnalyser(null);
          }
          source.onended = () => {
            relinquish();
            if (!signal.aborted) setPhase("idle");
            source?.disconnect();
          };
          source.start();
          setPhase("playing");
        } catch (cause) {
          relinquish();
          if (signal.aborted) return;
          setPhase("idle");
          setError(
            cause instanceof Error && cause.message === "missing key"
              ? "Voice needs a Sarvam key on the server."
              : "Couldn’t play this cue. Tap replay to try again.",
          );
        }
      },
      replay ? 0 : 250,
    );

    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        source?.stop();
        source?.disconnect();
      },
      { once: true },
    );
    return () => controller.abort();
  }, [context, url, count, repeat]);

  function stop() {
    current.current?.abort();
    setPhase("idle");
  }

  function toggle() {
    if (context) {
      stop();
      setContext(null);
    } else {
      play();
    }
  }
  return {
    caption: translation.url === url ? translation.caption : "",
    analyser,
    enabled: context !== null,
    phase,
    error,
    toggle,
    play,
    stop,
  };
}
