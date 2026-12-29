import { useCallback, useEffect, useRef, useState } from "react";
import { useCloud } from "./cloud";
import { Notes } from "./extras";
import Progress from "./progress";

type Member = {
  id: string;
  name: string;
  goal: string | null;
  target: number | null;
  days: number;
};
type View = { code: string | null; members: Member[] };
export default function Circle() {
  const cloud = useCloud();
  const [view, setView] = useState<View | null>(null);
  const [input, edit] = useState("");
  const [status, say] = useState("");
  const [pending, setPending] = useState("");
  const busy = !!pending;
  const serial = useRef(0);
  const run = useCallback(
    async (op: string, token?: string) => {
      if (!cloud) return;
      const id = ++serial.current;
      setPending(op);
      say("");
      try {
        const { data, error } = await cloud.family(op, token);
        if (id !== serial.current) return;
        if (error || !Array.isArray(data?.members)) throw Error();
        setView(data);
        if (op === "join") {
          edit("");
          say("Connected. You’re now sharing progress.");
        }
        if (op === "leave") say("Disconnected. Progress sharing stopped.");
      } catch {
        if (id !== serial.current) return;
        setView(null);
        say(
          op === "join"
            ? "Couldn’t connect. Check the code or ask for a new one."
            : "Family unavailable. Check your connection and refresh.",
        );
      } finally {
        if (id === serial.current) setPending("");
      }
    },
    [cloud],
  );
  useEffect(() => {
    void run("list");
    return () => {
      serial.current++;
    };
  }, [run]);
  if (!cloud)
    return (
      <section className="circle">
        <Notes name="your family" />
        <p className="family-guest">
          Sign in for invitations, private goals and messages. Anyone can join a walk with your
          link.
        </p>
      </section>
    );
  return (
    <section className="circle">
      <h2>Family goals</h2>
      <Notes name="your family" />
      <p>
        Each connection shares both people’s profile names, fitness goals, weekly targets and
        completed day counts (Mon–Sun, IST). Either person can disconnect.
      </p>
      <button type="button" disabled={busy} onClick={() => run("list")}>
        {pending === "list" ? "Loading progress…" : "Refresh progress"}
      </button>
      {view && !view.members.length && <p>Connect someone you’d like to cheer on this week.</p>}
      {view?.members.map((m) => (
        <article key={m.id}>
          <h3>{m.name}</h3>
          <p>
            {m.goal ?? "No goal yet"} · {m.days}
            {m.target ? ` / ${m.target}` : ""} days
          </p>
          <Progress
            label={m.name}
            max={m.target ?? 7}
            value={Math.min(m.days, m.target ?? 7)}
          />
          <Notes pair={m.id} name={m.name} />
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Stop sharing with ${m.name} and cancel your unused code?`))
                void run("leave", m.id);
            }}
          >
            Disconnect
          </button>
        </article>
      ))}
      <details open={!!view?.code || undefined}>
        <summary>Connect a family member</summary>
        <p>
          Send this one-use code privately. Whoever accepts within 15 minutes can see your
          shared details and future updates.
        </p>
        {view?.code ? (
          <>
            <input
              aria-label="Your invite code"
              readOnly
              value={view.code}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(view.code ?? "");
                  say("Code copied.");
                } catch {
                  say("Select and copy the code above.");
                }
              }}
            >
              Copy code
            </button>
            <button type="button" disabled={busy} onClick={() => run("cancel")}>
              Cancel code
            </button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => run("invite")}>
            Create sharing code
          </button>
        )}
        <label>
          Have a code?
          <input
            value={input}
            placeholder="Paste a family code"
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={busy || !input.trim()}
          onClick={() => run("join", input.trim())}
        >
          Connect and share my progress
        </button>
      </details>
      <div role="status">
        {{
          join: "Connecting…",
          leave: "Disconnecting…",
          invite: "Creating a private code…",
          cancel: "Cancelling code…",
        }[pending] ?? status}
      </div>
    </section>
  );
}
