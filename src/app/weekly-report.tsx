import { Playback, Processing } from "./feedback";
import "./weekly-report.css";
import { useEffect, useRef, useState } from "react";
import { report } from "../workout/report";
import type { Log } from "../workout/week";
import { type Cloud, useCloud } from "./cloud";
import Cowork from "./cowork";

type Week = ReturnType<typeof report>;
function paint(canvas: HTMLCanvasElement, week: Week) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const paper = "#faf6eb",
    ink = "#201e19",
    red = "#bf351b";
  function box(x: number, y: number, w: number, h: number, color = ink) {
    if (!c) return;
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    display = false,
  ) {
    if (!c) return;
    c.fillStyle = color;
    c.font = display ? `${size}px Anton` : `750 ${size}px "Archivo Variable", sans-serif`;
    c.fillText(text, x, y);
  }
  box(0, 0, 1080, 1080, paper);
  label("SaathSet", 60, 90, 49, red);
  c.textAlign = "right";
  label(week.range.toUpperCase(), 1020, 88, 30);
  c.textAlign = "left";
  box(60, 121, 960, 5);
  c.fillStyle = "#e65328";
  c.beginPath();
  c.arc(840, 355, 165, Math.PI, 2 * Math.PI);
  c.fill();
  for (let i = 0; i < 6; i++) box(670, 269 + i * 16, 340, 2 + i, paper);
  label("MY WEEK", 59, 354, 174, ink, true);
  box(60, 355, 960, 8);
  label(String(week.sets), 60, 591, 215, red, true);
  label("SETS LOGGED", 62, 649, 38);
  label(String(week.finishedDays), 550, 565, 141, ink, true);
  label("DAYS DONE", 550, 632, 30);
  label(String(week.moves), 811, 565, 141, ink, true);
  label("MOVES", 811, 632, 30);
  box(60, 702, 960, 3);
  label("SETS BY DAY", 60, 760, 31);
  const max = Math.max(1, ...week.days.map((d) => d.sets));
  for (const [i, d] of week.days.entries()) {
    const x = 60 + i * 139;
    const h = Math.round((119 * d.sets) / max);
    box(x, 947 - h, 124, h + 5, d.done ? red : ink);
    label(String(d.sets), x, 931 - h, 32, d.done ? red : ink);
    label(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"][i] ?? "", x, 1005, 29);
  }
}
type Job = { id: string; ticket: string };
function Studio({ cloud, week }: { cloud: Cloud; week: Week }) {
  const [lang, language] = useState("hi-IN");
  const [accessFailed, setAccessFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [enabled, allow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [job, save] = useState<Job | null>(null);
  const [message, say] = useState("");
  const [audio, listen] = useState("");
  const storage = [
    "saathset.studio",
    cloud.journalOwner,
    week.start,
    week.sets,
    week.finishedDays,
    lang,
  ].join(".");
  useEffect(() => {
    let active = true;
    request(cloud, { action: "access" })
      .then((r) => {
        if (!active || !r.enabled) return;
        allow(true);
        try {
          save(JSON.parse(sessionStorage.getItem(storage) ?? "null"));
        } catch {}
      })
      .catch(() => {
        if (active) setAccessFailed(true);
      });
    return () => {
      active = false;
    };
  }, [cloud, storage]);
  useEffect(() => {
    if (!job) return;
    let active = true,
      timer = 0,
      tries = 0;
    async function poll() {
      setChecking(true);
      try {
        const result = await request(cloud, {
          id: job?.id,
          ticket: job?.ticket,
          action: "check",
        });
        if (!active) return;
        if (result.url) {
          listen(result.url);
          say("Audio ready. This link expires.");
          return;
        }
        if (result.failed) {
          say("Dub failed. Check Content Studio before retrying.");
          return;
        }
        if (++tries < 30) {
          say("Dubbing your recap…");
          timer = window.setTimeout(poll, 5000);
          return;
        }
      } catch {
        if (active) say("Couldn’t check the dub. Try checking again later.");
        return;
      } finally {
        if (active) setChecking(false);
      }
      say("Check again later. Checking is free.");
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cloud, job]);
  async function start() {
    if (busy || job) return;
    setBusy(true);
    say("Creating your recap…");
    try {
      const result = await request(cloud, {
        action: "dub",
        sets: week.sets,
        days: week.finishedDays,
        lang,
      });
      const next = { id: result.id, ticket: result.ticket };
      try {
        sessionStorage.setItem(storage, JSON.stringify(next));
      } catch {}
      save(next);
    } catch {
      say("Could not confirm the dub. Check Sarvam jobs before retrying.");
    } finally {
      setBusy(false);
    }
  }
  if (accessFailed)
    return <p role="alert">Couldn’t check audio recap access. Reopen the recap to retry.</p>;
  if (!enabled) return null;
  return (
    <section>
      <strong>Content Studio · Audio recap</strong>
      <p>
        Send set and day totals to Sarvam for a preset voice dub. Bulbul and dubbing charges
        apply.
      </p>
      <select
        aria-label="Dub language"
        value={lang}
        disabled={busy}
        onChange={(e) => {
          setChecking(false);
          language(e.target.value);
          save(null);
          listen("");
          say("");
          allow(false);
        }}
      >
        <option value="hi-IN">Hindi</option>
        <option value="kn-IN">Kannada</option>
        <option value="ta-IN">Tamil</option>
      </select>
      {job ? (
        <button type="button" disabled={checking} onClick={() => save({ ...job })}>
          Check status
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={start}>
          Create paid dub
        </button>
      )}
      <p role="status">
        {busy || checking || message === "Dubbing your recap…" ? (
          <Processing text={message || "Checking your recap…"} />
        ) : (
          message
        )}
      </p>
      {audio && (
        <>
          <Playback label="Weekly recap" lang={lang} src={audio} />
          <a href={audio} target="_blank" rel="noreferrer">
            Open audio
          </a>
        </>
      )}
    </section>
  );
}
async function request(cloud: Cloud, body: object) {
  const response = await fetch("/api/studio", {
    method: "POST",
    headers: { Authorization: await cloud.authorization(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error();
  return response.json();
}
function Card({ week }: { week: Week }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cloud = useCloud();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    document.fonts.ready.then(() => {
      if (active && ref.current) {
        paint(ref.current, week);
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, [week]);
  function download() {
    if (!ref.current) return;
    const a = document.createElement("a");
    a.download = `SaathSet-${week.start}.png`;
    a.href = ref.current.toDataURL();
    a.click();
  }
  if (!week.sets)
    return (
      <>
        <p>No sets logged for {week.range}. Log a set in Train to make a card.</p>
        <Cowork week={week} />
      </>
    );
  return (
    <>
      <canvas
        width="1080"
        height="1080"
        ref={ref}
        aria-label={`${week.range}, sets logged: ${week.sets}, days done: ${week.finishedDays}, moves: ${week.moves}`}
      />
      <button type="button" disabled={!ready} onClick={download}>
        Download PNG
      </button>
      <p>
        Counts sets logged in Train, including unfinished sessions. Red bars mark completed
        days. Quick log notes are separate.
      </p>
      {cloud && <Studio key={cloud.journalOwner} cloud={cloud} week={week} />}
      <Cowork week={week} />
    </>
  );
}
export default function WeeklyReport({ clock, log }: { clock: Date; log: Log }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, show] = useState(false);
  const [previous, change] = useState(false);
  const week = open ? report(clock, log, previous) : null;
  return (
    <>
      <button
        type="button"
        className="weekly-open"
        onClick={() => {
          show(true);
          ref.current?.showModal();
        }}
      >
        Weekly recap ↗
      </button>
      <dialog
        className="weekly-report"
        aria-label="Weekly recap"
        ref={ref}
        onClose={() => show(false)}
      >
        <header>
          <select
            aria-label="Report week"
            value={previous ? "last" : "now"}
            onChange={(e) => change(e.target.value === "last")}
          >
            <option value="now">This week</option>
            <option value="last">Last week</option>
          </select>
          <button type="button" onClick={() => ref.current?.close()}>
            Close
          </button>
        </header>
        {week && <Card key={`${week.start}:${week.sets}:${week.finishedDays}`} week={week} />}
      </dialog>
    </>
  );
}
