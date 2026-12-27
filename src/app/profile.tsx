import { useEffect, useRef, useState } from "react";
import { coachLanguages, tones } from "../workout/cues";
import {
  type Profile as Data,
  goals,
  type Preferences,
  readFields,
  readProfile,
} from "../workout/profile";
import { useCloud } from "./cloud";
import { useRecorder } from "./use-recorder";

const key = "saathset.profile.v1";
type Props = Preferences & {
  onProfile?: (p: Data | null) => void;
  apply: (p: Preferences) => void;
  quiet: () => void;
};
export default function Profile(props: Props) {
  const cloud = useCloud();
  const [saved, setSaved] = useState<Data | null>(null);
  const [open, setOpen] = useState(false);
  const initial = useRef(props);
  useEffect(() => {
    try {
      const p = cloud
        ? cloud.profile
        : readProfile(JSON.parse(localStorage.getItem(key) ?? "null"));
      if (p) {
        setSaved(p);
        initial.current.apply(p);
        initial.current.onProfile?.(p);
      }
    } catch {
      /* Private browsing can disable storage. */
    }
  }, [cloud]);
  return (
    <div className="identity">
      <button
        type="button"
        onClick={() => {
          props.quiet();
          setOpen(true);
        }}
      >
        {saved ? "Edit profile" : "Set up my profile"} ↗
      </button>
      {saved && (
        <small>
          {saved.name && `${saved.name} · `}
          {saved.goal} · {saved.days}× a week · {saved.minutes} min
        </small>
      )}
      {open && (
        <Editor
          {...props}
          saved={saved}
          close={() => setOpen(false)}
          save={(p) => {
            setSaved(p);
            props.onProfile?.(p);
            props.apply(p ?? { tone: "buddy", language: "en-IN" });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Editor({
  language,
  tone,
  quiet,
  saved,
  close,
  save,
}: Props & { saved: Data | null; close: () => void; save: (p: Data | null) => void }) {
  const cloud = useCloud();
  const dialog = useRef<HTMLDialogElement>(null);
  const [bio, setBio] = useState("");
  const [draft, setDraft] = useState<Partial<Data>>(saved ?? { language, tone });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => {
      pending.current?.abort();
      el?.close();
    };
  }, []);
  const mic = useRecorder(quiet, (text) => setBio(text.slice(0, 300)), 12);
  const locked = busy || mic.phase !== "idle";
  async function preview() {
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: bio }),
        signal: controller.signal,
      });
      if (!res.ok) throw Error();
      const fields = readFields(await res.json());
      if (!fields) throw Error();
      setDraft((prev) => ({ ...prev, ...fields }));
      setNotice("Check the details below before saving.");
    } catch {
      setNotice("Couldn’t fill this in. You can enter your details below.");
    } finally {
      setBusy(false);
    }
  }
  function commit(p: Data | null) {
    try {
      if (cloud) cloud.saveProfile(p);
      else if (p) localStorage.setItem(key, JSON.stringify(p));
      else localStorage.removeItem(key);
      save(p);
    } catch {
      setNotice("Browser storage is unavailable. Changes weren’t saved.");
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={close} className="setup">
      <div className="legend">
        <h2 id="profile-title">Your training week</h2>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
      <p>
        Speak, type or fill in the fields yourself.{" "}
        {cloud ? "Saved to your account." : "Saved on this browser only."}
      </p>
      <textarea
        aria-label="Introduction"
        maxLength={300}
        disabled={locked}
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="I’m Kartik. I train four days a week for 45 minutes to build muscle. Coach me in Hindi."
      />
      <small>
        Recording sends up to 12 seconds to Sarvam Saaras. Autofill sends the text to Sarvam
        105B.
      </small>
      <div className="legend">
        {mic.phase === "idle" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setNotice("");
              void mic.start();
            }}
          >
            Record intro
          </button>
        ) : (
          <>
            {mic.recording ? (
              <button type="button" onClick={mic.send}>
                Send now
              </button>
            ) : (
              <span>Working…</span>
            )}
            <button type="button" onClick={mic.cancel}>
              Cancel
            </button>
          </>
        )}
        <button type="button" disabled={!bio.trim() || locked} onClick={preview}>
          {busy ? "Reading…" : "Autofill"}
        </button>
      </div>
      <div role="status">{mic.message || notice}</div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const p = readProfile(draft);
          if (p && !locked) commit(p);
        }}
      >
        <fieldset disabled={locked}>
          <label>
            First name (optional)
            <input
              maxLength={32}
              value={draft.name ?? ""}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            Goal
            <select
              required
              value={draft.goal ?? ""}
              onChange={(e) => setDraft({ ...draft, goal: e.target.value as Data["goal"] })}
            >
              <option value="">Choose a goal</option>
              {goals.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <div className="pair">
            {(["days", "minutes"] as const).map((k) => (
              <label key={k}>
                {k === "days" ? "Days per week" : "Minutes per session"}
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min="1"
                  max={k === "days" ? 7 : 240}
                  value={draft[k] ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      [k]: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </label>
            ))}
            {(["language", "tone"] as const).map((k) => (
              <label key={k}>
                {k === "language" ? "Language" : "Style"}
                <select
                  value={draft[k]}
                  onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                >
                  {Object.entries(k === "language" ? coachLanguages : tones).map(
                    ([v, title]) => (
                      <option key={v} value={v}>
                        {title}
                      </option>
                    ),
                  )}
                </select>
              </label>
            ))}
          </div>
          <button type="submit" className="commit">
            Save profile
          </button>
          {saved && (
            <button type="button" onClick={() => (remove ? commit(null) : setRemove(true))}>
              {remove ? "Confirm removal" : "Remove profile"}
            </button>
          )}
        </fieldset>
      </form>
    </dialog>
  );
}
