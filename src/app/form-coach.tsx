import { useCallback, useEffect, useRef, useState } from "react";
import { coachLanguages } from "../workout/cues";
import { cameraCue, counter, type Move, moves, type Point } from "../workout/motion";
import { useVoice } from "./use-voice";
import "./form-coach.css";

function draw(
  canvas: HTMLCanvasElement,
  points: number[],
  pose: Point[],
  w: number,
  h: number,
) {
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  const edges =
    points.length === 3
      ? [points.slice(0, 2), points.slice(1)]
      : [
          [11, 12],
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
          [11, 23],
          [12, 24],
          [23, 24],
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ];
  ctx.lineWidth = Math.max(w / 150, 3);
  ctx.strokeStyle = "#ffda65";
  ctx.fillStyle = "#231e18";
  for (const [i, j] of edges) {
    if (i === undefined || j === undefined || !points.includes(i) || !points.includes(j))
      continue;
    const a = pose[i],
      b = pose[j];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  for (const i of points) {
    const a = pose[i];
    if (!a) continue;
    ctx.beginPath();
    ctx.arc(a.x * w, a.y * h, ctx.lineWidth * 1.7, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
}

const empty = { reps: 0, gaps: 0, detail: "Waiting for movement", cue: "ready" };
export function SetCamera({
  move,
  target,
  language,
  review,
  cancel,
}: {
  move: Move;
  target?: number;
  language?: string;
  review: (count: number) => void;
  cancel: (reason?: string) => void;
}) {
  const report = useRef(empty);
  return (
    <div className="formcoach set-camera">
      <p className="camera-hint">{moves[move][1]}</p>
      <Live
        move={move}
        target={target}
        language={language}
        report={report}
        finish={cancel}
        review={review}
      />
    </div>
  );
}
function Live({
  move,
  finish,
  report,
  target,
  language,
  review,
}: {
  move: Move;
  finish: (error?: string) => void;
  target?: number;
  language?: string;
  review?: (count: number) => void;
  report: { current: typeof empty };
}) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [running, show] = useState(false);
  const [stats, update] = useState(empty);
  const [lang, choose] = useState(language ?? "en-IN");
  const reached = !!target && stats.reps >= target;
  const cueName = cameraCue(stats.reps, target, stats.cue);
  const voice = useVoice(`/api/coach?cue=${cueName}&lang=${lang}&tone=calm`, stats.reps);
  const tracker = useRef(counter(move));
  useEffect(() => {
    tracker.current = counter(move);
    report.current = empty;
    update(empty);
    const overlay = canvas.current;
    if (overlay) overlay.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
  }, [move, report]);
  useEffect(() => {
    const el = video.current,
      overlay = canvas.current;
    if (!el || !overlay) return;
    let stopped = false,
      stream: MediaStream | undefined,
      detector: import("@mediapipe/tasks-vision").PoseLandmarker | undefined;
    let id = 0,
      last = -100,
      frame = -1;
    function cleanup() {
      stopped = true;
      cancelAnimationFrame(id);
      stream?.getTracks().forEach((t) => {
        t.stop();
      });
      el?.pause();
      if (el) el.srcObject = null;
      detector?.close();
      detector = undefined;
    }
    function end(reason?: string) {
      if (!stopped) {
        cleanup();
        finish(reason);
      }
    }
    function hide() {
      if (document.hidden) end();
    }
    function pageHide() {
      end();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", pageHide);
    async function open() {
      try {
        const camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (stopped) {
          camera.getTracks().forEach((t) => {
            t.stop();
          });
          return;
        }
        stream = camera;
        camera
          .getVideoTracks()[0]
          ?.addEventListener("ended", () => end("Camera disconnected."));
        if (!el || !overlay) return;
        el.srcObject = camera;
        await el.play();
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        if (stopped) return;
        const files = await FilesetResolver.forVisionTasks("/pose", false);
        if (stopped) return;
        const model = await PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/pose/pose.task", delegate: "CPU" },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        if (stopped) {
          model.close();
          return;
        }
        detector = model;
        const loop = (t: number) => {
          if (stopped) return;
          try {
            if (
              t - last >= 80 &&
              el.readyState >= 2 &&
              el.currentTime !== frame &&
              el.videoHeight
            ) {
              last = t;
              frame = el.currentTime;
              const pose = model.detectForVideo(el, t).landmarks[0] ?? [];
              const s = tracker.current(pose, el.videoWidth / el.videoHeight, t);
              draw(overlay, s.points, pose, el.videoWidth, el.videoHeight);
              const cue =
                s.reps !== report.current.reps
                  ? "rep"
                  : s.cue === "frame" || s.cue === "ready"
                    ? s.cue
                    : report.current.cue === "rep"
                      ? "rep"
                      : "track";

              const label =
                s.cue === "ready"
                  ? " · Waiting for start"
                  : s.cue === "return"
                    ? " · Waiting for return"
                    : s.cue === "track"
                      ? " · Tracking"
                      : "";
              report.current = { reps: s.reps, gaps: s.gaps, detail: s.detail + label, cue };
              update(report.current);
              show(true);
              if (target && s.reps >= target) {
                cleanup();
                return;
              }
            }
            id = requestAnimationFrame(loop);
          } catch {
            end("Tracking stopped. Try again or use the manual log.");
          }
        };
        id = requestAnimationFrame(loop);
      } catch (e) {
        end(
          e instanceof Error && e.name === "NotAllowedError"
            ? "Camera permission denied. Allow access in your browser or use the manual log."
            : !stream
              ? "Camera unavailable. Use HTTPS or localhost and check your camera."
              : "Couldn’t load pose tracking. Check the model files and WebGL support.",
        );
      }
    }
    void open();
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", pageHide);
      cleanup();
    };
  }, [finish, report, target]);
  return (
    <>
      <Report {...stats} target={target} />
      <div className="lens" hidden={reached}>
        <video ref={video} muted playsInline aria-label="Mirrored camera preview">
          <track kind="captions" />
        </video>
        <canvas ref={canvas} />
      </div>
      <p aria-live={running && !reached ? "off" : "polite"}>
        {reached
          ? "Target reached. Camera off. Review your count before saving."
          : running
            ? stats.detail
            : "Opening camera and loading tracker…"}
      </p>
      {review && stats.reps > 0 && (
        <button type="button" className="log" onClick={() => review(stats.reps)}>
          Review {stats.reps} reps
        </button>
      )}
      <button className={review ? "" : "log"} type="button" onClick={() => finish()}>
        {review ? "Cancel camera" : "Stop camera"}
      </button>
      {running && (
        <div className="voicebar">
          <button type="button" onClick={voice.toggle}>
            {voice.enabled ? "Mute cues" : "Enable voice cues"}
          </button>
          <select
            aria-label="Voice language"
            value={lang}
            onChange={(e) => choose(e.target.value)}
          >
            {Object.entries(coachLanguages).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}
      {voice.error && <p role="alert">{voice.error}</p>}
    </>
  );
}
function Report({ reps, gaps, target }: { reps: number; gaps: number; target?: number }) {
  return (
    <div className="repbar">
      <b aria-live="polite">
        {reps}
        {target ? ` / ${target}` : ""} reps
      </b>
      <span>Tracking gaps · {gaps}</span>
    </div>
  );
}
export default function FormCoach() {
  const [move, pick] = useState<Move>("squat");
  const [live, start] = useState(false);
  const [status, say] = useState("");
  const report = useRef(empty);
  const finish = useCallback((error?: string) => {
    start(false);
    say(error ?? "Camera stopped.");
  }, []);
  return (
    <section className="formcoach">
      <div className="kicker">Camera rep counter</div>
      <h1>{moves[move][0]}</h1>
      <select
        aria-label="Exercise"
        value={move}
        onChange={(e) => {
          pick(e.target.value as Move);
          say("");
        }}
      >
        {Object.entries(moves).map(([key, [name]]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
      {live && <small> Switching exercises resets the count.</small>}
      <p className="camera-hint">{moves[move][1]}</p>
      {live ? (
        <Live move={move} finish={finish} report={report} />
      ) : (
        <>
          {status && (
            <>
              <p role="status">{status}</p>
              <Report {...report.current} />
            </>
          )}
          <p>
            Video stays on this device. MediaPipe sends usage and performance metrics to Google.
            Optional voice uses fixed cues from Sarvam. Counts are approximate and kept separate
            from the set log.
          </p>
          <button
            type="button"
            className="log"
            onClick={() => {
              report.current = empty;
              start(true);
            }}
          >
            Start camera
          </button>
        </>
      )}
      <a href="#train">Back to manual log</a>
    </section>
  );
}
