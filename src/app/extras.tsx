import { useEffect, useState } from "react";
import { coachLanguages } from "../workout/cues";
import { library, type Options, type Routine } from "../workout/routine";
import { fromSheet, type Row } from "../workout/sheet";
import { assist, storedProfile, useCloud } from "./cloud";
import { Playback, Processing, Recording } from "./feedback";
import { useRecorder } from "./use-recorder";
import "./extras.css";

function SheetPreview({ file, busy }: { file: File; busy: boolean }) {
  const [url, setUrl] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    fail(false);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return (
    <figure className="sheet-preview" aria-busy={busy}>
      {url && file.type !== "application/pdf" && !failed && (
        // biome-ignore lint/performance/noImgElement: Local file preview must stay in the browser.
        <img src={url} alt="Selected workout sheet" onError={() => fail(true)} />
      )}
      <figcaption>
        <strong>{file.name}</strong>
        <small>
          {Math.ceil(file.size / 1000)} KB · {file.type === "application/pdf" ? "PDF" : "Photo"}
        </small>
        {failed
          ? "Preview unavailable. Check the selected photo."
          : url && (
              <a href={url} target="_blank" rel="noopener noreferrer">
                Open preview ↗
              </a>
            )}
      </figcaption>
    </figure>
  );
}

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
  const [retry, setRetry] = useState(false);
  const [rows, editRows] = useState<Row[]>([]);
  const plan = fromSheet(rows, options);
  function change(index: number, patch: Partial<Row>) {
    editRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function scan() {
    if (!file) return;
    setRetry(false);
    wait(true);
    say("Reading your workout sheet…");
    preview("");
    editRows([]);
    try {
      const data = await assist(cloud, file);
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
      setRetry(true);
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
          setRetry(false);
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
      {file && <SheetPreview file={file} busy={busy} />}
      <button type="button" disabled={!file || busy || disabled} onClick={scan}>
        {retry ? "Retry reading sheet" : "Read sheet"}
      </button>
      <div role="status">{busy ? <Processing text={message} /> : message}</div>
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

export function Notes({ pair, name }: { pair?: string; name: string }) {
  const cloud = useCloud();
  const [draft, edit] = useState("");
  const [saved, set] = useState<{ mine: string | null; theirs: string | null }>();
  const [lang, choose] = useState<string>(() => storedProfile(cloud)?.language ?? "en-IN");
  const [notice, say] = useState("");
  const [busy, wait] = useState("");
  const [clip, play] = useState<{ caption: string; audio: string }>();
  const [suggestion, suggest] = useState("");
  function change(v: string) {
    play(undefined);
    edit(v);
    say("");
    suggest("");
  }
  const mic = useRecorder(
    () => {
      play(undefined);
      say("");
    },
    (v) => change(v.slice(0, 240)),
    10,
  );
  const activity = {
    read: "Loading notes…",
    send: "Sending your note…",
    remove: "Removing note…",
    listen: "Preparing audio…",
    rewrite: "Finding warmer wording…",
    tone: "Checking tone…",
  }[busy];

  async function act(action: string) {
    if (busy) return;
    mic.setMessage("");
    wait(action);
    say("");
    play(undefined);
    suggest("");
    try {
      if (action === "send" || action === "read" || action === "remove") {
        if (!cloud || !pair) return;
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
      const out = await assist(cloud, {
        action,
        text: action === "listen" && pair ? (saved?.theirs ?? "") : draft,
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
        if (pair && e.currentTarget.open && !locked) void act("read");
        else if (!e.currentTarget.open) {
          play(undefined);
          if (mic.phase !== "idle") mic.cancel();
        }
      }}
    >
      <summary>{pair ? `Notes with ${name}` : "Draft encouragement"}</summary>
      {pair && (
        <>
          <p>
            Only your latest note each is kept. Disconnecting clears both. Refresh to check for
            replies.
          </p>
          <button type="button" disabled={locked} onClick={() => act("read")}>
            Refresh notes
          </button>
          {saved && !saved.theirs && !busy && (
            <p>No note from {name} yet. Send a few words about their week.</p>
          )}
        </>
      )}
      {saved?.theirs && (
        <blockquote key={saved.theirs}>
          <small>From {name}</small>
          <span dir="auto">{saved.theirs}</span>
        </blockquote>
      )}
      {(saved?.theirs || (!pair && draft.trim())) && (
        <>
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
              <p className="appear" lang={lang === "od-IN" ? "or-IN" : lang} dir="auto">
                {clip.caption}
              </p>
              <Playback
                label={pair ? `Note from ${name}` : "Draft playback"}
                lang={lang === "od-IN" ? "or-IN" : lang}
                src={`data:audio/wav;base64,${clip.audio}`}
              />
            </>
          )}
        </>
      )}
      {saved?.mine && (
        <>
          <blockquote key={saved.mine}>
            <small>You sent</small>
            {saved.mine}
          </blockquote>
          <button type="button" disabled={locked} onClick={() => act("remove")}>
            Remove my note
          </button>
        </>
      )}
      <label>
        {cloud && !pair ? "Draft in English" : "English note"}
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
          <p className="appear">{suggestion}</p>
          <button type="button" onClick={() => change(suggestion)}>
            Use suggestion
          </button>
        </>
      )}
      <Recording mic={mic} />
      <div role="status">
        {activity ? <Processing text={activity} /> : mic.message || notice}
      </div>
      {pair ? (
        <button
          type="button"
          className="log"
          disabled={locked || !draft.trim() || !saved}
          onClick={() => act("send")}
        >
          {saved?.mine ? "Replace my note" : "Send note"}
        </button>
      ) : (
        <small>
          Draft only.{" "}
          {cloud
            ? "Open a connected member’s notes to send."
            : "Sign in and connect a family member to send. Copy your draft before leaving."}
        </small>
      )}
    </details>
  );
}
