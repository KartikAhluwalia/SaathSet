import { Mic, Sparkles, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { assist, useCloud } from "./cloud";
import { guestKeys, storeLocal } from "./device";
import { Processing, Recording } from "./feedback";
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
const key = guestKeys.kitchen;
function guestEntries(): Entry[] {
  const list = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (
    !Array.isArray(list) ||
    !list.every(
      (x) =>
        x &&
        typeof x.body === "string" &&
        typeof x.id === "string" &&
        typeof x.created_at === "string" &&
        (x.kind === "meal" || x.kind === "recipe"),
    )
  )
    throw Error();
  return list;
}
function Shared({ member, recipes }: { member: Member; recipes: Entry[] }) {
  const cloud = useCloud();
  const [id, pick] = useState("");
  const [view, set] = useState<{ mine: string | null; theirs: string | null }>();
  const [pending, wait] = useState("");
  const busy = !!pending;
  const [notice, say] = useState("");
  const selected = recipes.find((x) => x.id === id);
  async function run(action: string) {
    if (!cloud || busy) return;
    wait(
      action === "read"
        ? "Loading recipes…"
        : action === "share"
          ? "Sharing recipe…"
          : "Stopping sharing…",
    );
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
      say("Couldn’t confirm these recipes. Refresh recipes to check sharing.");
    } finally {
      wait("");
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
              <EntryText kind="recipe" body={view.theirs} />
            </article>
          ) : (
            <p>No recipe received yet. Share a favourite from your history below.</p>
          )}
          {view.mine && (
            <>
              <article>
                <b>Your shared copy</b>
                <EntryText kind="recipe" body={view.mine} />
              </article>
              <button type="button" disabled={busy} onClick={() => run("remove")}>
                Stop sharing
              </button>
            </>
          )}
          {!recipes.length ? (
            <p>Save a family recipe to share it with {member.name}.</p>
          ) : (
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
          )}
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
      <div role="status">{pending || notice}</div>
    </details>
  );
}
export default function Kitchen() {
  const cloud = useCloud();
  const [mode, choose] = useState<keyof typeof modes>("meal");
  const [transcript, heard] = useState("");
  const [draft, edit] = useState("");
  const [card, preview] = useState<string | null>(null);
  const [entries, set] = useState<Entry[]>([]);
  const [members, family] = useState<Member[] | null>(null);
  const [familyFailed, setFamilyFailed] = useState(false);
  const [pending, wait] = useState("");
  const busy = !!pending;
  const [notice, say] = useState("");
  const [history, setHistory] = useState<"loading" | "ready" | "failed">("loading");
  const ready = history === "ready";
  const mic = useRecorder(
    () => say(""),
    (v) => {
      heard(v);
      edit((prev) => [prev, v].filter(Boolean).join(" ").slice(0, 800));
      preview(null);
      say("");
    },
    10,
  );
  const locked = busy || mic.phase !== "idle";
  useEffect(() => {
    if (history !== "loading") return;
    let active = true;
    async function load() {
      try {
        if (cloud) {
          const { data, error } = await cloud.kitchen();
          if (error) throw Error();
          if (active) set(data ?? []);
        } else {
          if (active) set(guestEntries());
        }
        if (active) setHistory("ready");
      } catch {
        if (active) setHistory("failed");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [cloud, history]);
  useEffect(() => {
    if (!cloud || familyFailed || members) return;
    let active = true;
    async function loadMembers() {
      if (!cloud) return;
      try {
        const { data, error } = await cloud.family("list");
        if (error || !Array.isArray(data?.members)) throw Error();
        if (active) family(data.members);
      } catch {
        if (active) setFamilyFailed(true);
      }
    }
    void loadMembers();
    return () => {
      active = false;
    };
  }, [cloud, familyFailed, members]);
  async function generate() {
    if (locked) return;
    mic.setMessage("");
    say("");
    wait(
      {
        meal: "Understanding your meal…",
        recipe: "Formatting your recipe…",
        pantry: "Suggesting a dish…",
      }[mode],
    );
    try {
      const data = await assist(cloud, { action: mode, text: draft });
      if (typeof data.card !== "string" || !data.card.trim()) throw Error();
      preview(data.card);
      say("Review the draft before saving.");
    } catch (e) {
      say(
        e instanceof Error && e.message.includes("limit")
          ? e.message
          : mode === "pantry"
            ? "Couldn’t suggest a dish. Check your ingredients and try again."
            : "Couldn’t prepare a draft. Check quantities or save your own text.",
      );
    } finally {
      wait("");
    }
  }
  async function store(remove?: string) {
    if (!ready || locked) return;
    wait(remove ? "Removing entry…" : "Saving to your history…");
    mic.setMessage("");
    say("");
    try {
      const kind = mode === "meal" ? "meal" : "recipe";
      const body = (card ?? draft).trim();
      let next = (cloud ? entries : guestEntries()).filter((x) => x.id !== remove);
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
            ...next,
          ];
      }
      if (!cloud) {
        if (next.length > 50) {
          say("Browser history is full. Remove an entry first.");
          return;
        }
        storeLocal(key, JSON.stringify(next));
      }
      set(next.slice(0, 50));
      if (!remove) {
        heard("");
        edit("");
        preview(null);
      }
      say(remove ? "Entry removed." : "Saved to your history.");
    } catch {
      say("Couldn’t save changes. Your draft is still here.");
    } finally {
      wait("");
    }
  }
  return (
    <section className="kitchen">
      <div className="kicker">Meals</div>
      <h1>Maa’s kitchen</h1>
      <div className="kitchen-grid">
        <div>
          <div className="modes">
            {(Object.keys(modes) as (keyof typeof modes)[]).map((k) => (
              <button
                key={k}
                type="button"
                disabled={locked}
                aria-pressed={mode === k}
                onClick={() => {
                  if (mode !== k) {
                    if ((draft || card) && !window.confirm("Discard this draft and switch?"))
                      return;
                    heard("");
                    edit("");
                    mic.setMessage("");
                    choose(k);
                    preview(null);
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
                mic.setMessage("");
                heard("");
                edit(e.target.value);
                preview(null);
                say("");
              }}
            />
          </label>
          <small>
            Up to 10 seconds of audio go to Saaras for English text. Record again to add more.{" "}
            AI drafts send this text to Sarvam 105B.
          </small>
          {transcript && (
            <blockquote className="transcript appear" dir="auto">
              <small>Voice transcript</small>
              {transcript}
              {!draft.endsWith(transcript) && (
                <small>Check the 800-character limit in your entry.</small>
              )}
            </blockquote>
          )}
          <Recording mic={mic} />
          <div className="meal-actions">
            {mic.phase === "idle" ? (
              <button type="button" disabled={busy || draft.length >= 800} onClick={mic.start}>
                <Mic size={18} /> Add by voice
              </button>
            ) : (
              <>
                {mic.recording && (
                  <button type="button" onClick={mic.send}>
                    <Square size={14} fill="currentColor" /> Transcribe
                  </button>
                )}
                <button type="button" onClick={mic.cancel}>
                  Cancel
                </button>
              </>
            )}
            <button type="button" disabled={locked || !draft.trim()} onClick={generate}>
              <Sparkles size={18} /> {modes[mode][3]}
            </button>
          </div>
          {card !== null && (
            <>
              <div className="preview appear">
                {mode === "pantry" && <small>Recipe request · One serving</small>}
                <EntryText kind={mode === "meal" ? "meal" : "recipe"} body={card} />
              </div>
              <label className="draft">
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
              <button type="button" disabled={locked} onClick={() => preview(null)}>
                Discard draft
              </button>
            </>
          )}
          <div role="status">
            {pending ? <Processing text={pending} /> : mic.message || notice}
          </div>
          <button
            type="button"
            className="log"
            disabled={
              !ready || locked || !(card ?? draft).trim() || (mode === "pantry" && !card)
            }
            onClick={() => store()}
          >
            {mode === "meal" ? "Save meal" : "Save recipe"}
          </button>
          {!cloud && mode !== "meal" && (
            <small>
              Recipes stay on this device. Sign in to share a recipe with a family member.
            </small>
          )}
          {cloud && (
            <>
              <h2>Family table</h2>
              {familyFailed ? (
                <div role="alert">
                  Couldn’t load family connections.
                  <button type="button" onClick={() => setFamilyFailed(false)}>
                    Retry connections
                  </button>
                </div>
              ) : !members ? (
                <p role="status">Loading family connections…</p>
              ) : members.length ? (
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
        <div className="entries">
          <h2>Recent entries</h2>
          <small>
            {cloud
              ? "Latest 50 on your account. Only recipes you choose can be shared."
              : "Up to 50 on this browser, visible to anyone using guest mode."}
          </small>
          {history === "loading" && (
            <p role="status" className="skeleton">
              Loading history…
            </p>
          )}
          {history === "failed" && (
            <div role="alert">
              History unavailable. Your draft is still here.
              <button type="button" onClick={() => setHistory("loading")}>
                Retry history
              </button>
            </div>
          )}
          {ready && !entries.length && <p>Save your first meal or recipe to see it here.</p>}
          {entries.map((r) => (
            <article key={r.id}>
              <b>
                {r.kind === "meal" ? "Meal" : "Recipe"} ·{" "}
                {new Date(r.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </b>
              <EntryText body={r.body} kind={r.kind} />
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

// Preserve free-form entries, including edits to an AI draft.
function EntryText({ body, kind }: Pick<Entry, "body" | "kind">) {
  const lines = body.split("\n");
  const [first, second, ...rest] = lines;
  const estimate = lines.findIndex((line) => line.startsWith("Rough estimate ·"));
  if (
    kind === "meal" &&
    first &&
    estimate > 0 &&
    !lines.slice(estimate + 1).some((line) => line.startsWith("Rough estimate ·"))
  ) {
    const match =
      /^Rough estimate · Protein (\d{1,3}) g · Carbs (\d{1,3}) g · Fat (\d{1,3}) g$/.exec(
        lines[estimate] ?? "",
      );
    if (match?.slice(1).every((value) => Number(value) <= 500)) {
      const macros = [
        { label: "Protein", grams: Number(match[1]), factor: 4 },
        { label: "Carbs", grams: Number(match[2]), factor: 4 },
        { label: "Fat", grams: Number(match[3]), factor: 9 },
      ];
      const energy = macros.reduce((sum, m) => sum + m.grams * m.factor, 0);
      return (
        <div className="nutrition">
          <p>{lines.slice(0, estimate).join("\n")}</p>
          <strong>≈ {energy} kcal</strong>
          <small>Rough estimate from the macros for this portion</small>
          <div className="energy" aria-hidden="true">
            {macros.map((m) => (
              <span
                key={m.label}
                style={{ width: energy ? `${(100 * m.grams * m.factor) / energy}%` : "0%" }}
              />
            ))}
          </div>
          <div className="macros">
            {macros.map((m) => (
              <div key={m.label}>
                {m.label}
                <strong>{m.grams} g</strong>
              </div>
            ))}
          </div>
          <p>{lines.slice(estimate + 1).join("\n")}</p>
        </div>
      );
    }
  }
  if (kind === "recipe" && first && second === "" && rest.length) {
    const split = rest.indexOf("");
    const ingredients = rest.slice(0, split);
    const steps = rest.slice(split + 1);
    if (
      split > 0 &&
      ingredients.every((x) => x.startsWith("• ")) &&
      steps.length &&
      steps.every((x, i) => x.startsWith(`${i + 1}. `))
    ) {
      return (
        <div className="recipe-card">
          <strong>{first}</strong>
          <small>Ingredients</small>
          <p>{ingredients.join("\n")}</p>
          <small>Method</small>
          <p>{steps.join("\n")}</p>
        </div>
      );
    }
  }
  return <p>{body}</p>;
}
