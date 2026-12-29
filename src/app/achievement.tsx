import { Download, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Stats = {
  workout: string;
  date: string;
  exercises: number;
  sets: number;
  days: number;
  duration?: string;
  reps?: number;
};

// Only these aggregate fields reach the canvas. Never capture the surrounding page.
function paint(canvas: HTMLCanvasElement, stats: Stats) {
  const c = canvas.getContext("2d");
  if (!c) throw Error();
  const ink = "#201e19",
    paper = "#f9f5ed",
    accent = "#bc351d";
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    display = false,
    width = 948,
  ) {
    if (!c) return;
    c.fillStyle = color;
    c.font = display ? `${size}px Anton` : `750 ${size}px "Archivo Variable",sans-serif`;
    c.fillText(text, x, y, width);
  }
  c.fillStyle = paper;
  c.fillRect(0, 0, 1080, 1080);
  label("SaathSet", 64, 100, 56, accent);
  c.textAlign = "right";
  label(stats.date.toUpperCase(), 1016, 96, 31);
  c.textAlign = "left";
  c.fillRect(64, 135, 952, 4);
  label("SESSION COMPLETE", 64, 220, 34, accent);
  label(stats.workout.toUpperCase(), 60, 388, 150, ink, true);
  c.fillStyle = accent;
  c.beginPath();
  c.arc(835, 595, 165, Math.PI, 2 * Math.PI);
  c.fill();
  c.fillStyle = paper;
  for (let i = 0; i < 6; i++) c.fillRect(665, 505 + i * 16, 340, 2 + i);
  c.fillStyle = ink;
  c.fillRect(0, 594, 1080, 304);
  label(
    `${stats.days} ${stats.days === 1 ? "DAY" : "DAYS"} DONE THIS WEEK`,
    64,
    555,
    35,
    ink,
    false,
    575,
  );
  const columns = [
    [String(stats.exercises), stats.exercises === 1 ? "EXERCISE" : "EXERCISES"],
    [String(stats.sets), stats.sets === 1 ? "SET" : "SETS"],
    ...(stats.reps !== undefined ? [[String(stats.reps), "REPS"]] : []),
    ...(stats.duration ? [[stats.duration, "ELAPSED"]] : []),
  ];
  const spacing = 966 / columns.length;
  columns.forEach(([value, title], i) => {
    label(
      value ?? "",
      64 + spacing * i,
      777,
      120,
      i ? "#f9f5ed" : "#ff6947",
      true,
      spacing - 24,
    );
    label(title ?? "", 64 + spacing * i, 845, 30, paper, false, spacing - 15);
  });
  label("Har set mein, aapke saath.", 64, 1010, 51, accent);
}

export default function Achievement(stats: Stats) {
  const [open, toggle] = useState(false);
  return (
    <details className="achievement" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Share workout card</summary>
      {open && <Preview {...stats} key={JSON.stringify(stats)} />}
    </details>
  );
}

function Preview({ workout, date, sets, days, duration, exercises, reps }: Stats) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File>();
  const [message, say] = useState("Preparing PNG…");
  const [native, allow] = useState(false);
  useEffect(() => {
    let active = true;
    async function render() {
      await document.fonts.ready;
      if (!active || !canvas.current) return;
      paint(canvas.current, { workout, date, sets, days, duration, exercises, reps });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.current?.toBlob(resolve, "image/png"),
      );
      if (!active) return;
      if (!blob) throw Error();
      const image = new File([blob], `SaathSet-${date}.png`, { type: "image/png" });
      setFile(image);
      say("");
      try {
        allow(!!navigator.share && !!navigator.canShare?.({ files: [image] }));
      } catch {
        allow(false);
      }
    }
    void render().catch(() => {
      if (active) say("Couldn’t create the card. Reopen to retry.");
    });
    return () => {
      active = false;
    };
  }, [workout, date, sets, days, duration, exercises, reps]);
  function download() {
    if (!file) return;
    const link = document.createElement("a");
    link.download = file.name;
    link.href = URL.createObjectURL(file);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function share() {
    if (!file) return;
    say("");
    try {
      await navigator.share({ files: [file], title: "SaathSet" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      say("Sharing is unavailable. Choose Download PNG to save your card.");
    }
  }
  return (
    <>
      <canvas
        ref={canvas}
        width={1080}
        height={1080}
        aria-label={`${workout} · ${date} · ${sets} ${sets === 1 ? "set" : "sets"} · ${exercises} ${exercises === 1 ? "exercise" : "exercises"}`}
      />
      {file && (
        <div>
          <button type="button" onClick={download}>
            <Download size={18} />
            Download PNG
          </button>
          {native && (
            <button type="button" onClick={share}>
              <Share2 size={18} />
              Share PNG
            </button>
          )}
        </div>
      )}
      <span aria-live="polite">{message}</span>
    </>
  );
}
