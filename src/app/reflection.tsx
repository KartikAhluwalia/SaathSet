import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { takeAudioFocus } from "./audio-focus";
import { aiHeaders, assist, type Cloud, useCloud } from "./cloud";
import { storeLocal } from "./device";
import { AudioActivity, type Levels, Processing, Recording } from "./feedback";
import { useRecorder } from "./use-recorder";
import "./extras.css";

type AgentConfig = { org_id: string; workspace_id: string; app_id: string };
type Call = { release?: () => void; agent?: ConversationAgent; timer?: number };

export default function Reflection({ day }: { day: string }) {
  const cloud = useCloud();
  const [expanded, expand] = useState(false);
  const [date, select] = useState("");
  const storageKey = `saathset.reflection.v1.${cloud?.journalOwner ?? "guest"}.${date || day}`;
  return (
    <details className="extras" onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>Training journal</summary>
      {expanded && (
        <>
          <label>
            Journal date
            <input
              type="date"
              value={date || day}
              max={day}
              onChange={(e) => select(e.target.value)}
            />
          </label>
          <Journal key={storageKey} storageKey={storageKey} cloud={cloud} />
        </>
      )}
    </details>
  );
}
function Journal({ storageKey, cloud }: { storageKey: string; cloud: Cloud | null }) {
  const [note, edit] = useState(() => {
    try {
      return localStorage.getItem(storageKey) ?? "";
    } catch {
      return "";
    }
  });
  const [draft, review] = useState("");
  const [insight, setInsight] = useState("");
  const [thinking, think] = useState(false);
  async function reflect() {
    if (!note.trim() || thinking) return;
    think(true);
    setInsight("");
    say("");
    mic.setMessage("");
    try {
      const data = await assist(cloud, { action: "reflection", text: note.trim() });
      if (typeof data.question !== "string" || !data.question.trim())
        throw Error("Couldn’t prepare a question.");
      setInsight(data.question);
    } catch (error) {
      say(error instanceof Error ? error.message : "Try again later.");
    } finally {
      think(false);
    }
  }
  const [message, say] = useState("");
  const [config, configure] = useState<AgentConfig | null>();
  const [configFailed, setConfigFailed] = useState(false);
  const active = useRef<Call | null>(null);
  const levels = useRef<Levels>({ input: null, output: null });
  const [since, setSince] = useState<number>();
  const [status, show] = useState("");
  const mic = useRecorder(
    () => say(""),
    review,
    25,
    async (blob, signal) => {
      const data = await assist(cloud, blob, signal);
      if (!signal.aborted)
        say(
          data.degraded
            ? "Raw transcript only. Check the wording."
            : "Check this draft before adding it.",
        );
      return data.text;
    },
  );
  const end = useCallback((reason: string) => {
    const call = active.current;
    if (!call) return;
    active.current = null;
    call.release?.();
    window.clearTimeout(call.timer);
    void call.agent?.stop().catch(() => {});
    setSince(undefined);
    show("");
    say(reason);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/voice/config", {
      headers: cloud ? {} : { "X-SaathSet-Guest": "1" },
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => {
        if (!cloud && r.status === 403) return null;
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) configure(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setConfigFailed(true);
      });
    const leave = () => end("Call ended.");
    const hide = () => {
      if (document.hidden) leave();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      controller.abort();
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      leave();
    };
  }, [end, cloud]);
  async function start() {
    if (!config || active.current || mic.phase !== "idle") return;
    const call: Call = {};
    active.current = call;
    call.release = takeAudioFocus(() => end("Call ended."));
    mic.setMessage("");
    say("");
    show("Connecting to your coach…");
    call.timer = window.setTimeout(() => end("Two-minute call ended."), 120000);
    const failed = "Coach unavailable. Check microphone access or try later.";
    try {
      const [sdk, headers] = await Promise.all([
        import("@sarvam/voice-agents-sdk/browser"),
        aiHeaders(cloud),
      ]);
      if (active.current !== call) return;
      const audio = new sdk.BrowserAudioInterface();
      const begin = audio.start.bind(audio);
      audio.start = async (input) => {
        if (active.current !== call) return;
        try {
          await begin(input);
        } finally {
          if (active.current !== call) await audio.stop();
        }
      };
      levels.current = { input: null, output: null };
      const agent = new sdk.ConversationAgent({
        apiKey: "",
        baseUrl: `${location.origin}/api/voice/`,
        customHeaders: headers,
        audioInterface: audio,
        config: {
          ...config,
          interaction_type: sdk.InteractionType.CALL,
          user_identifier: crypto.randomUUID(),
          user_identifier_type: "custom",
          input_sample_rate: 16000,
          output_sample_rate: 16000,
        },
        audioLevelCallback: ({ direction, peak }) => {
          if (active.current === call)
            levels.current[direction] = { peak, time: performance.now() };
        },
        stateCallback: (state) => {
          if (active.current !== call) return;
          if (state === "error") end(failed);
          else if (state === "listening" || state === "speaking") {
            const now = performance.now();
            setSince((previous) => previous ?? now);
            show(state === "listening" ? "Listening…" : "Coach speaking…");
          }
        },
        endCallback: async () => {
          if (active.current === call) end("Call ended.");
        },
      });
      call.agent = agent;
      await agent.start();
      if (active.current !== call) await agent.stop();
    } catch {
      if (active.current === call) end(failed);
    }
  }
  function save(value: string) {
    mic.setMessage("");
    try {
      if (!value) setInsight("");
      if (value) storeLocal(storageKey, value);
      else storeLocal(storageKey, null);
      edit(value);
      say(value ? "Saved on this browser." : "Entry removed.");
    } catch {
      say("Couldn’t save here. Copy your note before leaving.");
    }
  }
  const tooLong = note.length + draft.length + Number(!!note) > 1200;
  return (
    <>
      <label>
        Reflection
        <textarea
          value={note}
          disabled={thinking}
          maxLength={1200}
          placeholder="What would you repeat or change next time?"
          onChange={(e) => {
            setInsight("");
            edit(e.target.value);
            say("");
          }}
        />
      </label>
      <small>
        {cloud
          ? "Saved only in this browser for this account. Anyone with device access may see it."
          : "Anyone using this browser as a guest can read these notes. They stay here when you sign in."}{" "}
        Save before closing or changing dates.
      </small>
      <button
        type="button"
        disabled={thinking || !note.trim() || !!status || mic.phase !== "idle"}
        onClick={reflect}
      >
        {thinking ? (
          <Processing text="Reading your reflection…" />
        ) : (
          "Suggest a reflection question"
        )}
      </button>
      <small>
        Requesting a question sends your written reflection to Sarvam. The question is not
        saved.
      </small>
      {insight && <blockquote dir="auto">{insight}</blockquote>}
      <div className="recap-actions">
        <button type="button" disabled={!note.trim()} onClick={() => save(note.trim())}>
          Save reflection
        </button>
        <button
          type="button"
          disabled={thinking}
          onClick={() => {
            if (window.confirm("Delete this reflection from this browser?")) save("");
          }}
        >
          Delete entry
        </button>
      </div>
      <p>
        Dictate sends audio to Sarvam when you finish or after 25 seconds. Cancel before then to
        discard it.
      </p>
      {mic.phase === "idle" ? (
        <button type="button" disabled={thinking || !!status || !!draft} onClick={mic.start}>
          Dictate reflection
        </button>
      ) : (
        <>
          {mic.recording && (
            <button type="button" onClick={mic.send}>
              Finish dictation
            </button>
          )}
          <button type="button" onClick={mic.cancel}>
            Cancel dictation
          </button>
          <Recording mic={mic} processing="Preparing draft…" />
        </>
      )}
      {draft && (
        <>
          <label>
            Dictation draft
            <textarea value={draft} onChange={(e) => review(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={thinking || !draft.trim() || tooLong}
            onClick={() => {
              setInsight("");
              edit([note, draft.trim()].filter(Boolean).join("\n"));
              review("");
              say("Added. Save your reflection to keep it.");
            }}
          >
            Add to reflection
          </button>
          <button
            type="button"
            onClick={() => {
              review("");
              say("");
            }}
          >
            Discard draft
          </button>
          {tooLong && <small>Shorten the combined entry to 1,200 characters.</small>}
        </>
      )}
      {configFailed && (
        <p role="alert">
          Couldn’t check voice coach availability. Reopen the journal to retry.
        </p>
      )}
      {config && (
        <>
          <p>
            Talk through your workout with a Sarvam voice agent. Calls stream audio to Sarvam
            and may be recorded. Calls do not include your written note.
          </p>
          {status ? (
            <button type="button" onClick={() => end("Call ended.")}>
              End call
            </button>
          ) : (
            <button type="button" disabled={thinking || mic.phase !== "idle"} onClick={start}>
              Talk to coach · 2 min
            </button>
          )}
        </>
      )}
      {config === null && !configFailed && !cloud && (
        <small>
          Live calls need a guest-enabled coach. Sign in for account calls or use dictation
          here.
        </small>
      )}
      {status ? (
        since === undefined ? (
          <Processing text={status} />
        ) : (
          <AudioActivity
            text={status}
            since={since}
            speaking={status === "Coach speaking…"}
            signal={levels}
          />
        )
      ) : (
        <div role="status">{mic.message || message}</div>
      )}
    </>
  );
}
