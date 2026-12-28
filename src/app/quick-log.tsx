import { Mic, X } from "lucide-react";
import { useState } from "react";
import { splitRecap } from "../workout/recap";
import { useRecorder } from "./use-recorder";
import "./quick-log.css";

const welcomeKey = "saathset.welcome.v1";
export function Welcome() {
  const [hidden, hide] = useState(() => {
    try {
      return localStorage.getItem(welcomeKey) === "seen";
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  return (
    <aside className="first-lap" aria-label="Welcome to SaathSet">
      <div>
        <p>
          Your workouts, nutrition and family. <span>Together, in your language.</span>
        </p>
        <details>
          <summary>Explore as a guest</summary>
          Train with a <a href="#train">voice coach</a>,{" "}
          <a href="#form">count reps on camera</a>, <a href="#meals">log a meal</a> or{" "}
          <a href="#family">walk with family</a>. Write in your journal below. Sign in for
          nutrition estimates and shared family goals.
        </details>
      </div>
      <button
        type="button"
        aria-label="Dismiss introduction"
        onClick={() => {
          hide(true);
          try {
            localStorage.setItem(welcomeKey, "seen");
          } catch {
            /* Session only */
          }
        }}
      >
        <X size={18} />
      </button>
    </aside>
  );
}

export function QuickLog({ day, owner }: { day: string; owner?: string }) {
  const [date, select] = useState("");
  const [open, toggle] = useState(false);
  const key = `saathset.recap.v1.${owner ?? "guest"}.${date || day}`;
  return (
    <details className="extras recap" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Quick log · Voice or text</summary>
      {open && (
        <>
          <label>
            Workout date
            <input
              type="date"
              max={day}
              value={date || day}
              onChange={(e) => {
                if (e.target.validity.valid) select(e.target.value);
              }}
            />
          </label>
          <Recap key={key} storageKey={key} guest={!owner} />
        </>
      )}
    </details>
  );
}
type Entry = { id: string; name: string };
function read(key: string): Entry[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(rows) &&
      rows.every((row) => typeof row?.name === "string" && typeof row.id === "string")
      ? rows
      : [];
  } catch {
    return [];
  }
}
function Recap({ storageKey, guest }: { storageKey: string; guest: boolean }) {
  const [saved, store] = useState(() => read(storageKey));
  const [text, write] = useState("");
  const [rows, edit] = useState<string[]>([]);
  const [message, say] = useState("");
  const mic = useRecorder(
    () => say(""),
    (transcript) => {
      if (!transcript.trim()) {
        say("No words detected. Try speaking again or type below.");
        return;
      }
      write(transcript);
      edit(splitRecap(transcript));
    },
    12,
  );
  function persist(next: Entry[]) {
    try {
      if (JSON.stringify(read(storageKey)) !== JSON.stringify(saved)) {
        say("This day changed in another tab. Reopen Quick log before saving.");
        return false;
      }
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      store(next);
      return true;
    } catch {
      say("Couldn’t save here. Copy your entries before leaving.");
      return false;
    }
  }
  function reset() {
    edit([]);
    write("");
    say("");
    mic.setMessage("");
  }
  const busy = mic.phase !== "idle";
  return (
    <>
      <small>
        Saved in this browser only, separate from your weekly goal and planned sets.{" "}
        {guest && "Guests on this browser share these entries."}
      </small>
      {saved.length > 0 && (
        <div className="recap-list">
          <strong>Logged · {saved.length}</strong>
          {saved.map((item, i) => (
            <div className="movement" key={item.id}>
              <span>{item.name}</span>
              <button
                type="button"
                aria-label={`Delete ${item.name}`}
                onClick={() => {
                  if (
                    confirm("Remove this exercise?") &&
                    persist(saved.filter((_, j) => j !== i))
                  )
                    say("Exercise removed.");
                }}
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </div>
      )}
      <p>What did you do?</p>
      <small>Try “3 sets of squats, 10 push-ups and a 15 minute walk.”</small>
      {!busy && !text && (
        <>
          <button type="button" onClick={mic.start}>
            <Mic size={18} />
            Speak your workout
          </button>
          <small>
            Audio goes to Sarvam Saaras on finish or after 12 seconds for English transcription.
            Cancel before then to discard.
          </small>
        </>
      )}
      {busy && (
        <div className="recap-actions">
          {mic.recording ? (
            <button type="button" onClick={mic.send}>
              Finish recording
            </button>
          ) : (
            <span>{mic.phase === "asking" ? "Waiting for microphone…" : "Transcribing…"}</span>
          )}
          <button type="button" onClick={mic.cancel}>
            Cancel recording
          </button>
        </div>
      )}
      {!busy &&
        (!rows.length ? (
          <>
            <textarea
              aria-label="Workout recap"
              rows={2}
              maxLength={600}
              placeholder="Or type your exercises here"
              value={text}
              onChange={(e) => {
                write(e.target.value);
                say("");
                mic.setMessage("");
              }}
            />
            <div className="recap-actions">
              <button
                type="button"
                disabled={!text.trim()}
                onClick={() => {
                  const parts = splitRecap(text);
                  if (!parts.length) say("Include an exercise to review.");
                  else {
                    edit(parts);
                    say("");
                  }
                }}
              >
                Review exercises
              </button>
              {text && (
                <button type="button" onClick={reset}>
                  Clear
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <blockquote>{text}</blockquote>
            <strong>Review exercises · {rows.length}</strong>
            <small>Check each line before saving. Add or remove lines as needed.</small>
            {rows.map((row, i) => (
              <div className="movement" key={String(i)}>
                <b>{String(i + 1).padStart(2, "0")}</b>
                <input
                  aria-label={`Exercise ${i + 1}`}
                  value={row}
                  onChange={(e) => edit(rows.map((v, j) => (i === j ? e.target.value : v)))}
                />
                <button
                  type="button"
                  aria-label={`Remove exercise ${i + 1}`}
                  onClick={() => edit(rows.filter((_, j) => j !== i))}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            <div className="recap-actions">
              <button type="button" onClick={() => edit([...rows, ""])}>
                + Add exercise
              </button>
              <button type="button" onClick={reset}>
                Discard
              </button>
            </div>
            <button
              type="button"
              className="save-recap"
              disabled={rows.some((row) => !row.trim())}
              onClick={() => {
                if (
                  persist([
                    ...saved,
                    ...rows.map((item) => ({ name: item.trim(), id: crypto.randomUUID() })),
                  ])
                ) {
                  reset();
                  say("Workout saved on this browser.");
                }
              }}
            >
              Save {rows.length} {rows.length === 1 ? "exercise" : "exercises"}
            </button>
          </>
        ))}
      <div role="status">{message || mic.message}</div>
    </>
  );
}
