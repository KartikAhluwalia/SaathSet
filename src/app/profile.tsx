import { useEffect, useRef, useState } from "react";
import { coachLanguages, tones } from "../workout/cues";
import {
  type Profile as Data,
  goals,
  type Preferences,
  readFields,
  readProfile,
} from "../workout/profile";
import { profileKey as key, storedProfile, useCloud } from "./cloud";
import { guestKeys, storeLocal } from "./device";
import { Processing, Recording } from "./feedback";
import { useRecorder } from "./use-recorder";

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
    const p = storedProfile(cloud);
    if (p) {
      setSaved(p);
      initial.current.apply(p);
      initial.current.onProfile?.(p);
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
  const [local] = useState(() => (cloud && !saved ? storedProfile(null) : null));
  const [draft, setDraft] = useState<Partial<Data>>(saved ?? { language, tone });
  const [notice, setNotice] = useState("");
  const [guide, setGuide] = useState(false);
  const question = !draft.goal
    ? "What would you like to work on?"
    : !draft.days
      ? "How many days a week would suit you?"
      : !draft.minutes
        ? "How many minutes can you spare each time?"
        : "";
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
    mic.setMessage("");
    setGuide(false);
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: bio }),
        signal: controller.signal,
      });
      if (res.status === 422) {
        setNotice("I couldn’t pick out training preferences from that.");
        setGuide(true);
        return;
      }
      if (!res.ok) throw Error();
      const fields = readFields(await res.json());
      if (!fields) throw Error();
      setDraft((prev) => ({
        ...prev,
        ...fields,
        ...(!saved && {
          name: prev.name || fields.name,
          goal: prev.goal || fields.goal,
          days: prev.days || fields.days,
          minutes: prev.minutes || fields.minutes,
        }),
      }));
      setGuide(true);
      setNotice("Check the details below before saving.");
    } catch {
      setGuide(true);
      setNotice("Autofill is unavailable. You can still finish here.");
    } finally {
      setBusy(false);
    }
  }
  function commit(p: Data | null) {
    try {
      if (cloud) cloud.saveProfile(p);
      else if (p) storeLocal(key, JSON.stringify(p));
      else storeLocal(key, null);
      if (!cloud) {
        try {
          storeLocal(guestKeys.coach, null);
        } catch {
          /* Profile write succeeded. */
        }
      }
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
      {local && (
        <button
          type="button"
          disabled={locked}
          onClick={() => {
            setDraft(local);
            setNotice(
              "Review the guest profile below. Save profile to copy only these fields to your account.",
            );
          }}
        >
          Review guest profile for import
        </button>
      )}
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
            {mic.recording && (
              <button type="button" onClick={mic.send}>
                Send now
              </button>
            )}
            <button type="button" onClick={mic.cancel}>
              Cancel
            </button>
          </>
        )}
        <button type="button" disabled={!bio.trim() || locked} onClick={preview}>
          {busy ? <Processing text="Reading your introduction…" /> : "Autofill"}
        </button>
      </div>
      <Recording mic={mic} />
      <div role="status">{mic.message || notice}</div>
      {guide && question && !locked && (
        <div className="profile-guide">
          <strong aria-live="polite">{question}</strong>
          <div>
            {!draft.goal
              ? goals.map((goal) => (
                  <button key={goal} type="button" onClick={() => setDraft({ ...draft, goal })}>
                    {goal}
                  </button>
                ))
              : (!draft.days ? [1, 2, 3, 4, 5, 6, 7] : [10, 15, 20, 30, 45, 60]).map((n) => (
                  <button
                    type="button"
                    key={n}
                    onClick={() =>
                      setDraft({ ...draft, [!draft.days ? "days" : "minutes"]: n })
                    }
                  >
                    {n}
                    {draft.days ? " min" : ""}
                  </button>
                ))}
          </div>
          <small>You can also edit the fields below.</small>
        </div>
      )}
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
