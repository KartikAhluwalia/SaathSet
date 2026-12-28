import { useEffect, useRef, useState } from "react";
export function useRecorder(
  quiet: () => void,
  receive: (text: string) => void,
  seconds = 5,
  processClip?: (clip: Blob, signal: AbortSignal) => Promise<string>,
) {
  const [phase, setPhase] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => {
    function leave() {
      pending.current?.abort();
      setPhase("idle");
    }
    function hide() {
      if (document.hidden && recorder.current?.state === "recording") leave();
    }
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      pending.current?.abort();
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  async function submit(blob: Blob, signal: AbortSignal) {
    if (signal.aborted) return;
    setPhase("sending");
    try {
      if (processClip) {
        const text = await processClip(blob, signal);
        if (!signal.aborted) receive(text);
        return;
      }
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
      receive(transcript);
    } catch (error) {
      if (!signal.aborted)
        setMessage(
          processClip && error instanceof Error
            ? error.message || "Dictation unavailable. Type instead."
            : "Couldn’t hear that. Try again or use the buttons.",
        );
    } finally {
      if (!signal.aborted) setPhase("idle");
    }
  }

  async function start() {
    if (phase !== "idle") return;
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
      if (signal.aborted || document.hidden) {
        release();
        if (!signal.aborted) setPhase("idle");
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
      const timer = window.setTimeout(stop, seconds * 1000);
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
  return {
    phase,
    start,
    cancel,
    recording,
    message,
    setMessage,
    activity: {
      idle: "",
      asking: "Waiting for microphone…",
      recording: "Listening to your voice…",
      sending: "Transcribing…",
    }[phase],
    send: () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
    },
  };
}
