import { useEffect, useState } from "react";
import { useCloud } from "./cloud";
import { useRecorder } from "./use-recorder";
import "./kitchen.css";

type Entry = { id: string; kind: "meal" | "recipe"; body: string; created_at: string };
type Member = { id: string; name: string };
const modes = {
  meal: [
    "Log a meal",
    "What did you eat?",
    "1 bowl of rajma, 1 cup of rice and cucumber",
    "Estimate meal",
  ],
  recipe: [
    "Family recipe",
    "How do you make it?",
    "For the filling, crumble 100 g paneer…",
    "Format recipe",
  ],
  pantry: [
    "From my kitchen",
    "What do you have?",
    "Paneer, tomatoes, spinach and cumin",
    "Suggest a dish",
  ],
} as const;
const key = "saathset.guest.kitchen.v1";
function Shared({ member, recipes }: { member: Member; recipes: Entry[] }) {
  const cloud = useCloud();
  const [id, pick] = useState("");
  const [view, set] = useState<{ mine: string | null; theirs: string | null }>();
  const [busy, wait] = useState(false);
  const [notice, say] = useState("");
  const selected = recipes.find((x) => x.id === id);
  async function run(action: string) {
    if (!cloud) return;
    wait(true);
    say("");
    try {
      const { data, error } = await cloud.recipe(member.id, action, selected?.id);
      if (error || !data) throw Error();
      set(data);
      if (action === "share") {
        say(`Shared with ${member.name}.`);
        pick("");
      }
      if (action === "remove") say("Sharing stopped.");
    } catch {
      set(undefined);
      say("Couldn’t load this connection. Reopen Meals and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !busy) void run("read");
      }}
    >
      <summary>Recipes with {member.name}</summary>
      <button type="button" disabled={busy} onClick={() => run("read")}>
        Refresh recipes
      </button>
      {view && (
        <>
          {view.theirs ? (
            <article>
              <b>From {member.name}</b>
              <p>{view.theirs}</p>
            </article>
          ) : (
            <p>No recipe received yet.</p>
          )}
          {view.mine && (
            <>
              <article>
                <b>Your shared copy</b>
                <p>{view.mine}</p>
              </article>
              <button type="button" disabled={busy} onClick={() => run("remove")}>
                Stop sharing
              </button>
            </>
          )}
          <label>
            Choose a saved recipe
            <select
              value={selected?.id ?? ""}
              onChange={(e) => pick(e.target.value)}
              disabled={busy}
            >
              <option value="">Select recipe</option>
              {recipes.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.body.split("\n")[0]?.slice(0, 55)}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <p>{selected.body}</p>
              <small>
                This replaces your last shared copy. Deleting the private original leaves this
                copy until you stop sharing or disconnect.
              </small>
              <button
                type="button"
                className="log"
                disabled={busy}
                onClick={() => run("share")}
              >
                Share with {member.name}
              </button>
            </>
          )}
        </>
      )}
      <div role="status">{busy ? "Updating…" : notice}</div>
    </details>
  );
}
export default function Kitchen() {
  const cloud = useCloud();
  const [mode, choose] = useState<keyof typeof modes>("meal");
  const [draft, edit] = useState("");
  const [card, preview] = useState("");
  const [entries, set] = useState<Entry[]>([]);
  const [members, family] = useState<Member[]>([]);
  const [busy, wait] = useState(false);
  const [notice, say] = useState("");
  const [ready, enable] = useState(false);
  const mic = useRecorder(
    () => {},
    (v) => {
      edit((prev) => [prev, v].filter(Boolean).join(" ").slice(0, 800));
      preview("");
      say("");
    },
    10,
  );
  const locked = busy || mic.phase !== "idle";
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (cloud) {
          const { data, error } = await cloud.kitchen();
          if (error) throw Error();
          if (active) set(data ?? []);
        } else {
          const list = JSON.parse(localStorage.getItem(key) ?? "[]");
          if (!Array.isArray(list)) throw Error();
          if (active)
            set(
              list.filter(
                (x) =>
                  x &&
                  typeof x.body === "string" &&
                  typeof x.id === "string" &&
                  typeof x.created_at === "string",
              ),
            );
        }
        if (active) enable(true);
      } catch {
        if (active)
          say("History unavailable. Check storage or the kitchen migration and reload.");
      }
    }
    void load();
    if (cloud)
      void cloud.family("list").then(({ data }) => {
        if (active) family(data?.members ?? []);
      });
    return () => {
      active = false;
    };
  }, [cloud]);
  async function generate() {
    if (!cloud) return;
    say("");
    wait(true);
    try {
      const data = await cloud.assist({ action: mode, text: draft });
      preview(data.card);
      say("Review the draft before saving.");
    } catch (e) {
      say(
        e instanceof Error && e.message.includes("limit")
          ? e.message
          : "Couldn’t prepare a draft. Check quantities or save your own text.",
      );
    } finally {
      wait(false);
    }
  }
  async function store(remove?: string) {
    wait(true);
    say("");
    try {
      const kind = mode === "meal" ? "meal" : "recipe";
      const body = card.trim() || draft.trim();
      let next = entries.filter((x) => x.id !== remove);
      if (remove) {
        if (cloud && (await cloud.removeEntry(remove)).error) throw Error();
      } else {
        if (!body) return;
        if (cloud) {
          const { data, error } = await cloud.addEntry(kind, body);
          if (error || !data) throw Error();
          next = [data, ...entries];
        } else
          next = [
            { id: crypto.randomUUID(), kind, body, created_at: new Date().toISOString() },
            ...entries,
          ];
      }
      if (!cloud) {
        if (next.length > 50) {
          say("Browser history is full. Remove an entry first.");
          return;
        }
        localStorage.setItem(key, JSON.stringify(next));
      }
      set(next.slice(0, 50));
      if (!remove) {
        edit("");
        preview("");
      }
      say(remove ? "Entry removed." : "Saved to your history.");
    } catch {
      say("Couldn’t save changes. Your draft is still here.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="kitchen">
      <div className="kicker">Meals</div>
      <h1>Maa’s kitchen</h1>
      <div className="kitchen-grid">
        <div>
          <div className="modes">
            {(Object.keys(modes) as (keyof typeof modes)[])
              .filter((k) => cloud || k !== "pantry")
              .map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={locked}
                  aria-pressed={mode === k}
                  onClick={() => {
                    if (mode !== k) {
                      if ((draft || card) && !window.confirm("Discard this draft and switch?"))
                        return;
                      edit("");
                      choose(k);
                      preview("");
                      say("");
                    }
                  }}
                >
                  {modes[k][0]}
                </button>
              ))}
          </div>
          <label>
            {modes[mode][1]}
            <textarea
              maxLength={800}
              disabled={locked}
              value={draft}
              placeholder={modes[mode][2]}
              onChange={(e) => {
                edit(e.target.value);
                preview("");
                say("");
              }}
            />
          </label>
          <small>
            Voice sends 10 seconds to Saaras for English text. Record again to append.
            {cloud
              ? " AI drafts send this text to Sarvam 105B."
              : " Sign in for AI drafts and family sharing."}
          </small>
          <div>
            {mic.phase === "idle" ? (
              <button type="button" disabled={busy || draft.length >= 800} onClick={mic.start}>
                Add by voice
              </button>
            ) : (
              <>
                {mic.recording && (
                  <button type="button" onClick={mic.send}>
                    Transcribe
                  </button>
                )}
                <button type="button" onClick={mic.cancel}>
                  Cancel
                </button>
              </>
            )}
            {cloud && (
              <button type="button" disabled={locked || !draft.trim()} onClick={generate}>
                {modes[mode][3]}
              </button>
            )}
          </div>
          {card && (
            <>
              <label>
                Review draft
                <textarea
                  rows={9}
                  maxLength={2200}
                  disabled={locked}
                  value={card}
                  onChange={(e) => preview(e.target.value)}
                />
              </label>
              <small>
                {mode === "meal"
                  ? "Approximate amounts vary with portions and cooking methods."
                  : "Check quantities, allergens and cooking steps."}
              </small>
              <button type="button" disabled={locked} onClick={() => preview("")}>
                Discard draft
              </button>
            </>
          )}
          <div role="status">{busy ? "Working…" : mic.message || notice}</div>
          <button
            type="button"
            className="log"
            disabled={
              !ready || locked || !(card || draft).trim() || (mode === "pantry" && !card)
            }
            onClick={() => store()}
          >
            {mode === "meal" ? "Save meal" : "Save recipe"}
          </button>
          {cloud && (
            <>
              <h2>Family table</h2>
              {members.length ? (
                members.map((m) => (
                  <Shared
                    key={m.id}
                    member={m}
                    recipes={entries.filter((x) => x.kind === "recipe")}
                  />
                ))
              ) : (
                <a href="#family">Connect a family member</a>
              )}
            </>
          )}
        </div>
        <div>
          <h2>Recent entries</h2>
          <small>
            {cloud
              ? "Latest 50 on your account. Only recipes you choose can be shared."
              : "Up to 50 on this browser, visible to anyone using guest mode."}
          </small>
          {ready && !entries.length && <p>Your first saved meal or recipe will appear here.</p>}
          {entries.map((r) => (
            <article key={r.id}>
              <b>
                {r.kind === "meal" ? "Meal" : "Recipe"} ·{" "}
                {new Date(r.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </b>
              <p>{r.body}</p>
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete this entry? Shared copies stay until you stop sharing.",
                    )
                  )
                    void store(r.id);
                }}
              >
                Delete entry
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
