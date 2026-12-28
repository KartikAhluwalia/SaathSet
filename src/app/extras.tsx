import { useState } from "react";
import { coachLanguages } from "../workout/cues";
import { library, type Options, type Routine } from "../workout/routine";
import { fromSheet, type Row } from "../workout/sheet";
import { useCloud } from "./cloud";
import { useRecorder } from "./use-recorder";
import "./extras.css";

export function Sheet({
  options,
  begin,
  apply,
  disabled,
}: {
  options: Options;
  begin: (r: Routine) => void;
  apply: (text: string) => void;
  disabled: boolean;
}) {
  const cloud = useCloud();
  const [file, pick] = useState<File>();
  const [text, preview] = useState("");
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const [rows, editRows] = useState<Row[]>([]);
  const plan = fromSheet(rows, options);
  function change(index: number, patch: Partial<Row>) {
    editRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  if (!cloud) return <small>Sign in to import a trainer’s PDF or photo.</small>;
  async function scan() {
    if (!file || !cloud) return;
    wait(true);
    say("Reading your workout sheet…");
    preview("");
    editRows([]);
    try {
      const data = await cloud.assist(file);
      preview(data.text);
      editRows(data.rows ?? []);
      say(
        data.partial
          ? "Partial scan. Some rows or pages are missing. Compare with the original."
          : data.rows?.length
            ? "Check each exercise against your sheet before starting."
            : "Only preferences found. Review the details below.",
      );
    } catch (e) {
      say(
        e instanceof Error
          ? e.message
          : "Couldn’t read the sheet. Type your preferences below.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="extras">
      <summary>Import a trainer’s sheet</summary>
      <p>
        Choose one session as a PDF, JPG or PNG up to 3 MB. Remove personal details. Read sheet
        sends the entire file to Sarvam Document AI. Review up to six exercises from the first
        session.
      </p>
      <input
        aria-label="Workout sheet"
        type="file"
        accept="image/png,image/jpeg,application/pdf"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          preview("");
          editRows([]);
          pick(undefined);
          say("");
          if (!f) return;
          if (
            !f.size ||
            f.size > 3000000 ||
            !["application/pdf", "image/png", "image/jpeg"].includes(f.type)
          ) {
            say("Choose a PDF, JPG or PNG up to 3 MB.");
            return;
          }
          pick(f);
        }}
      />
      <button type="button" disabled={!file || busy || disabled} onClick={scan}>
        Read sheet
      </button>
      <div role="status">{message}</div>
      {rows.length > 0 && (
        <>
          <h2>Review your session</h2>
          <small>
            Choose a match for unfamiliar names. Use 1–4 sets and a single rep count per
            exercise. Only confirmed movements and targets go into your routine.
          </small>
          {rows.map((row, i) => (
            <div className="sheet-row" key={String(i + 1) + row.source}>
              <strong>
                {i + 1}. {row.source || "Unnamed exercise"}
              </strong>
              <label>
                Exercise {i + 1}
                <select value={row.name} onChange={(e) => change(i, { name: e.target.value })}>
                  <option value="">Choose exercise</option>
                  {library.map((m) => (
                    <option key={m.name}>{m.name}</option>
                  ))}
                </select>
              </label>
              <div className="routine-grid">
                <label>
                  Sets
                  <input
                    inputMode="numeric"
                    maxLength={2}
                    value={row.sets}
                    onChange={(e) => change(i, { sets: e.target.value })}
                  />
                </label>
                <label>
                  Reps per set
                  <input
                    inputMode="numeric"
                    maxLength={3}
                    value={row.reps}
                    onChange={(e) => change(i, { reps: e.target.value })}
                  />
                </label>
              </div>
              <button type="button" onClick={() => editRows(rows.filter((_, j) => j !== i))}>
                Remove exercise {i + 1}
              </button>
            </div>
          ))}
          <p>
            {plan
              ? `${plan.options.equipment} · ${rows.length} exercises`
              : "Check names and counts. Use distinct exercises and separate machines from dumbbells."}
          </p>
          <button
            type="button"
            className="log"
            disabled={disabled || !plan}
            onClick={() => plan && begin(plan)}
          >
            Start reviewed session
          </button>
        </>
      )}
      {text && (
        <>
          <p>{text}</p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              apply(text);
              preview("");
              editRows([]);
              say("Edit the request below, then choose Use my request.");
            }}
          >
            Replace request with these details
          </button>
        </>
      )}
    </details>
  );
}

export function Notes({ pair, name }: { pair: string; name: string }) {
  const cloud = useCloud();
  const [draft, edit] = useState("");
  const [saved, set] = useState<{ mine: string | null; theirs: string | null }>();
  const [lang, choose] = useState<string>(cloud?.profile?.language ?? "en-IN");
  const [notice, say] = useState("");
  const [busy, wait] = useState("");
  const [clip, play] = useState<{ caption: string; audio: string }>();
  const [suggestion, suggest] = useState("");
  function change(v: string) {
    edit(v);
    say("");
    suggest("");
  }
  const mic = useRecorder(
    () => {},
    (v) => change(v.slice(0, 240)),
    10,
  );
  if (!cloud) return null;
  async function act(action: string) {
    if (!cloud || busy) return;
    mic.setMessage("");
    wait(action);
    say("");
    play(undefined);
    suggest("");
    try {
      if (action === "send" || action === "read" || action === "remove") {
        const { data, error } = await cloud.note(
          pair,
          action === "read" ? undefined : action === "remove" ? "" : draft.trim(),
        );
        if (error || !data) throw Error("Check the connection and try again.");
        set(data);
        if (action !== "read") {
          edit("");
          say(action === "send" ? "Note sent." : "Your note was removed.");
        }
        return;
      }
      const out = await cloud.assist({
        action,
        text: action === "listen" ? (saved?.theirs ?? "") : draft,
        lang,
      });
      if (action === "listen") play(out);
      if (action === "rewrite") suggest(out.text);
      if (action === "tone")
        say(
          out.tone === "pressure"
            ? "This may feel like pressure. Try offering to join them."
            : out.tone === "warm"
              ? "This sounds encouraging."
              : "The tone is unclear. Try adding a personal detail.",
        );
    } catch (e) {
      if (action === "read") set(undefined);
      say(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait("");
    }
  }
  const locked = !!busy || mic.phase !== "idle";
  return (
    <details
      className="extras"
      onToggle={(e) => {
        if (e.currentTarget.open && !locked) void act("read");
        else if (!e.currentTarget.open && mic.phase !== "idle") mic.cancel();
      }}
    >
      <summary>Notes with {name}</summary>
      <p>
        Only your latest note each is kept. Disconnecting clears both. Refresh to check for
        replies.
      </p>
      <button type="button" disabled={locked} onClick={() => act("read")}>
        Refresh notes
      </button>
      {saved?.theirs && (
        <>
          <blockquote>{saved.theirs}</blockquote>
          <label>
            Listen in
            <select
              value={lang}
              disabled={locked}
              onChange={(e) => {
                choose(e.target.value);
                play(undefined);
              }}
            >
              {Object.entries(coachLanguages).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={locked} onClick={() => act("listen")}>
            Prepare audio
          </button>
          {clip && (
            <>
              <p>{clip.caption}</p>
              <audio controls src={`data:audio/wav;base64,${clip.audio}`}>
                <track kind="captions" />
              </audio>
            </>
          )}
        </>
      )}
      {saved?.mine && (
        <>
          <p>You sent · {saved.mine}</p>
          <button type="button" disabled={locked} onClick={() => act("remove")}>
            Remove my note
          </button>
        </>
      )}
      <label>
        English note
        <textarea
          value={draft}
          disabled={locked}
          maxLength={240}
          placeholder={`What would you like to say to ${name}?`}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <small>
        Recording sends up to 10 seconds to Saaras for English text. Tone, rewrite and audio
        tools send the selected text to Sarvam. Review before sending.
      </small>
      {mic.phase === "idle" ? (
        <button type="button" disabled={!!busy} onClick={mic.start}>
          Record note
        </button>
      ) : (
        <>
          {mic.recording && (
            <button type="button" onClick={mic.send}>
              Transcribe note
            </button>
          )}
          <button type="button" onClick={mic.cancel}>
            Cancel recording
          </button>
        </>
      )}
      <button type="button" disabled={locked || !draft.trim()} onClick={() => act("tone")}>
        Check tone
      </button>
      <button type="button" disabled={locked || !draft.trim()} onClick={() => act("rewrite")}>
        Suggest warmer wording
      </button>
      {suggestion && (
        <>
          <p>{suggestion}</p>
          <button type="button" onClick={() => change(suggestion)}>
            Use suggestion
          </button>
        </>
      )}
      <div role="status">
        {mic.activity ||
          mic.message ||
          ({
            read: "Loading notes…",
            send: "Sending your note…",
            remove: "Removing note…",
            listen: "Preparing audio…",
            rewrite: "Finding warmer wording…",
            tone: "Checking tone…",
          }[busy] ??
            notice)}
      </div>
      <button
        type="button"
        className="log"
        disabled={locked || !draft.trim() || !saved}
        onClick={() => act("send")}
      >
        {saved?.mine ? "Replace my note" : "Send note"}
      </button>
    </details>
  );
}
