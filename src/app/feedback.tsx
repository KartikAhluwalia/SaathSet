import { LoaderCircle, Volume2 } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { takeAudioFocus } from "./audio-focus";
import type { useRecorder } from "./use-recorder";
import type { useVoice } from "./use-voice";

export type Levels = Record<"input" | "output", { time: number; peak: number } | null>;
type Signal = AnalyserNode | RefObject<Levels>;

function Wave({ signal, speaking }: { signal: Signal; speaking: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const analyser = "current" in signal ? null : signal;
    const samples = new Float32Array(analyser?.fftSize ?? 0);
    const bars = new Float32Array(40);
    let frame = 0,
      last = 0;
    function paint(now: number) {
      if (!ctx || !canvas) return;
      frame = requestAnimationFrame(paint);
      if (now - last < 40) return;
      last = now;
      if (analyser) {
        analyser.getFloatTimeDomainData(samples);
        const step = Math.floor(samples.length / bars.length);
        for (let i = 0; i < bars.length; i++) {
          let peak = 0;
          for (let j = i * step; j < (i + 1) * step; j++)
            peak = Math.max(peak, Math.abs(samples[j] ?? 0));
          bars[i] = peak;
        }
      } else if ("current" in signal) {
        const level = signal.current[speaking ? "output" : "input"];
        bars.copyWithin(0, 1);
        bars[bars.length - 1] = level && now - level.time < 120 ? level.peak : 0;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = getComputedStyle(canvas).color;
      bars.forEach((v, i) => {
        const height = Math.max(2, Math.min(56, Math.sqrt(v) * 74));
        ctx.fillRect(i * 6, 28 - height / 2, 4, height);
      });
    }
    function refresh() {
      cancelAnimationFrame(frame);
      if (!motion.matches) frame = requestAnimationFrame(paint);
    }
    refresh();
    motion.addEventListener("change", refresh);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", refresh);
    };
  }, [signal, speaking]);
  return <canvas ref={ref} width={240} height={56} aria-label="Audio waveform" />;
}

function Duration({ since }: { since: number }) {
  const [seconds, set] = useState(0);
  useEffect(() => {
    const tick = () => set(Math.floor((performance.now() - since) / 1000));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <span className="elapsed">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

export function Processing({ text }: { text: string }) {
  return (
    <span className="processing">
      <LoaderCircle size={16} aria-hidden="true" />
      {text}
    </span>
  );
}

export function AudioActivity({
  text,
  signal,
  since,
  speaking = false,
}: {
  text: string;
  signal?: Signal | null;
  since?: number;
  speaking?: boolean;
}) {
  return (
    <div className="sound" data-speaking={speaking}>
      {speaking ? <Volume2 size={18} aria-hidden="true" /> : <i aria-hidden="true" />}
      <span aria-live="polite">{text}</span>
      {signal && <Wave signal={signal} speaking={speaking} />}
      {since !== undefined && <Duration since={since} />}
    </div>
  );
}
export function Recording({
  mic,
  processing = "Transcribing…",
}: {
  mic: ReturnType<typeof useRecorder>;
  processing?: string;
}) {
  if (mic.phase === "idle") return null;
  if (mic.recording)
    return (
      <AudioActivity
        text={mic.activity}
        signal={mic.capture?.analyser}
        since={mic.capture?.since}
      />
    );
  return (
    <div aria-live="polite">
      <Processing text={mic.phase === "sending" ? processing : mic.activity} />
    </div>
  );
}
export function Cue({ voice }: { voice: ReturnType<typeof useVoice> }) {
  if (voice.phase === "idle") return null;
  return voice.phase === "loading" ? (
    <Processing text="Preparing voice cue…" />
  ) : (
    <AudioActivity text="Coach speaking…" speaking signal={voice.analyser} />
  );
}

// Keep native controls and the original playback path, including for remote dubs.
export function Playback({ src, label, lang }: { src: string; label: string; lang: string }) {
  const element = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [meter, setMeter] = useState<AnalyserNode | null>(null);
  useEffect(() => {
    const player = element.current as
      | (HTMLAudioElement & { captureStream?: () => MediaStream })
      | null;
    if (!playing || !player) return;
    const relinquish = takeAudioFocus(() => player.pause());
    if (!player.captureStream) return relinquish;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    try {
      stream = player.captureStream();
      if (stream.getAudioTracks().length) {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        setMeter(analyser);
      }
    } catch {
      /* Native playback remains available without cross-origin access. */
    }
    return () => {
      relinquish();
      stream?.getTracks().forEach((track) => {
        track.stop();
      });
      void context?.close().catch(() => {});
      setMeter(null);
    };
  }, [playing]);
  return (
    <>
      <audio
        controls
        ref={element}
        aria-label={label}
        lang={lang}
        src={src}
        onPlaying={() => setPlaying(true)}
        onWaiting={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setPlaying(false)}
      >
        <track kind="captions" />
      </audio>
      {playing && <AudioActivity text="Playing audio…" speaking signal={meter} />}
    </>
  );
}
