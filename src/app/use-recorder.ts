import { useEffect, useRef, useState } from "react";
import { takeAudioFocus } from "./audio-focus";
export function useRecorder(
  quiet: () => void,
  receive: (text: string) => void,
  seconds = 5,
  processClip?: (clip: Blob, signal: AbortSignal) => Promise<string>,
) {
  const [phase, setPhase] = useState<"idle" | "asking" | "recording" | "sending">("idle");
  const [capture, setCapture] = useState<{ since: number; analyser?: AnalyserNode }>();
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
      if (signal.aborted) return;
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
      if (typeof transcript !== "string" || !transcript.trim()) {
        setMessage("No words detected. Try recording again or type instead.");
        return;
      }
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
    const relinquish = takeAudioFocus(() => {
      controller.abort();
      setPhase("idle");
      setMessage("Recording cancelled to start another audio action.");
    });
    signal.addEventListener("abort", relinquish, { once: true });
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let analyser: AnalyserNode | undefined;
    const release = () => {
      relinquish();
      if (context) {
        void context.close().catch(() => {});
        context = undefined;
      }
      if (recorder.current?.stream === stream) recorder.current = null;
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
    try {
      // Unlock on the tap. Recording still works without Web Audio.
      try {
        context = new AudioContext();
        void context.resume().catch(() => {});
      } catch {}
      signal.addEventListener("abort", release, { once: true });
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
      for (const track of stream.getAudioTracks()) {
        track.addEventListener(
          "ended",
          () => {
            if (signal.aborted || recorder.current?.stream !== stream) return;
            controller.abort();
            setPhase("idle");
            setMessage("Microphone disconnected. Reconnect it and try again.");
          },
          { once: true },
        );
      }
      const mic = new MediaRecorder(stream, { mimeType });
      recorder.current = mic;
      if (context) {
        try {
          const meter = context.createAnalyser();
          meter.fftSize = 1024;
          context.createMediaStreamSource(stream).connect(meter);
          analyser = meter;
        } catch {}
      }
      signal.removeEventListener("abort", release);
      const chunks: Blob[] = [];
      mic.ondataavailable = (e) => chunks.push(e.data);
      const stop = () => {
        if (mic.state === "recording") mic.stop();
        release();
      };
      const timer = window.setTimeout(stop, seconds * 1000);
      const abort = () => {
        clearTimeout(timer);
        stop();
      };
      signal.addEventListener("abort", abort, { once: true });
      mic.onerror = () => {
        if (signal.aborted) return;
        controller.abort();
        setMessage("Recording failed. Try again or use the buttons.");
        setPhase("idle");
      };
      mic.onstop = () => {
        signal.removeEventListener("abort", abort);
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
      setCapture({ since: performance.now(), analyser });
      setPhase("recording");
    } catch (error) {
      release();
      if (signal.aborted) return;
      controller.abort();
      setMessage(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Mic unavailable. Allow microphone access in your browser or continue without voice."
          : "Mic unavailable. Check your input device or continue without voice.",
      );
      setPhase("idle");
    }
  }
  function cancel() {
    pending.current?.abort();
    setPhase("idle");
  }
  useEffect(() => {
    if (phase !== "recording") setCapture(undefined);
  }, [phase]);
  const recording = phase === "recording";
  return {
    phase,
    capture,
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
