import { ArrowUpRight, Camera, Check, Mic, Timer } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cameraMove } from "../workout/motion";
import type { Profile } from "../workout/profile";
import {
  alternatives,
  build,
  currentMove,
  defaults,
  fields,
  focuses,
  gear,
  levels,
  library,
  type Options,
  places,
  type Routine,
  record,
  setOffset,
  setsAt,
  split,
} from "../workout/routine";
import { dateKey, finished, type Log, today, weekOf } from "../workout/week";
import { assist, storedProfile, useCloud } from "./cloud";
import Completion from "./completion";
import { Sheet } from "./extras";
import { Processing, Recording } from "./feedback";
import { SetCamera } from "./form-coach";
import Progress from "./progress";
import { useRecorder } from "./use-recorder";

function Rest({ until, skip }: { until: number; skip: () => void }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const timer = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [until]);
  return until > now ? (
    <div className="legend rest">
      <strong role="timer">
        <Timer size={18} /> Rest · {Math.ceil((until - now) / 1000)}s
      </strong>
      <button type="button" onClick={skip}>
        Skip rest
      </button>
    </div>
  ) : null;
}
function Picker<T extends string>({
  label,
  value,
  items,
  change,
}: {
  label: string;
  value: T;
  items: readonly T[];
  change: (v: T) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value as T)}>
        {items.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
    </label>
  );
}
function Builder({
  profile,
  count,
  save,
}: {
  profile: Profile | null;
  count: number;
  save: (r: Routine) => void;
}) {
  const [o, set] = useState(() => defaults(profile, count));
  const [note, write] = useState("");
  const [notice, say] = useState("");
  const [waiting, wait] = useState(false);
  const mic = useRecorder(() => {}, write, 10);
  const tooLong = note.trim().length > 300;
  function update(change: Partial<Options>) {
    const next = { ...o, ...change };
    if (!change.place && change.equipment === "Gym machines") next.place = "Gym";
    if (next.place === "Home" && next.equipment === "Gym machines")
      next.equipment = "Bodyweight";
    set(next);
  }
  async function interpret() {
    mic.setMessage("");
    say("");
    wait(true);
    try {
      const response = await fetch("/api/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: note }),
      });
      const data = response.ok && fields(await response.json());
      if (!data) throw Error();
      update(data);
      say("Check the selections below before you start.");
    } catch {
      say("Couldn’t read that request. Choose your settings below.");
    } finally {
      wait(false);
    }
  }
  const invalidMinutes = !Number.isInteger(o.minutes) || o.minutes < 1 || o.minutes > 240;
  const r = build(o, profile?.goal);
  const plan = split(profile?.days ?? 3);
  return (
    <>
      <div className="kicker">Your week · {profile?.goal ?? "Training"}</div>
      <h1>Build a routine</h1>
      <div className="strip">
        {plan.map((f, i) => (
          <span key={String(i + 1) + f} className={i === count % plan.length ? "chosen" : ""}>
            {i + 1} / {f}
          </span>
        ))}
      </div>
      <div className="workout">
        <div>
          <Sheet
            options={o}
            begin={save}
            apply={write}
            disabled={waiting || mic.phase !== "idle"}
          />
          <label>
            What works today?
            <textarea
              maxLength={300}
              value={note}
              placeholder="20 minutes at home, legs, no equipment"
              onChange={(e) => write(e.target.value)}
              disabled={waiting || mic.phase !== "idle"}
            />
          </label>
          <small>
            Voice sends up to 10s to Saaras. Review the text before sending it to Sarvam 105B.
          </small>
          <div className="legend">
            {mic.phase === "idle" ? (
              <button type="button" disabled={waiting} onClick={mic.start}>
                <Mic size={18} /> Speak preferences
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
            <button
              type="button"
              disabled={waiting || tooLong || !note.trim() || mic.phase !== "idle"}
              onClick={interpret}
            >
              {waiting ? <Processing text="Reading preferences…" /> : "Use my request"}
            </button>
          </div>
          <Recording mic={mic} />
          <small aria-live="polite">
            {mic.phase === "idle" &&
              (tooLong
                ? "Shorten your request to 300 characters before sending."
                : mic.message || notice)}
          </small>
          <fieldset disabled={waiting} className="routine-grid">
            <Picker
              label="Location"
              value={o.place}
              items={places}
              change={(place) => update({ place })}
            />
            <Picker
              label="Available equipment"
              value={o.equipment}
              items={gear.filter((g) => o.place === "Gym" || g !== "Gym machines")}
              change={(equipment) => update({ equipment })}
            />
            <Picker
              label="Focus"
              value={o.focus}
              items={focuses}
              change={(focus) => update({ focus })}
            />
            <Picker
              label="Experience"
              value={o.level}
              items={levels}
              change={(level) => update({ level })}
            />
            <label>
              Minutes
              <input
                type="number"
                min={1}
                max={240}
                value={o.minutes || ""}
                onChange={(e) => update({ minutes: Number(e.target.value) })}
              />
            </label>
            <Picker
              label="Energy"
              items={["Usual", "Take it easy"]}
              value={o.easy ? "Take it easy" : "Usual"}
              change={(v) => update({ easy: v !== "Usual" })}
            />
          </fieldset>
        </div>
        <section>
          <div className="kicker">Preview · {r.names.length * r.sets} sets</div>
          {r.names.map((name) => (
            <div className="move" key={name}>
              <strong>{name}</strong>
              <span>× {r.sets}</span>
            </div>
          ))}
          {invalidMinutes && (
            <p role="alert">Enter a whole number of minutes from 1 to 240 to begin.</p>
          )}
          <p>Time is an estimate. Rest as long as you need.</p>
          <button
            className="log"
            type="button"
            disabled={waiting || mic.phase !== "idle" || invalidMinutes}
            onClick={() => save(r)}
          >
            Begin routine
          </button>
        </section>
      </div>
    </>
  );
}
function Active({
  r,
  save,
  language,
}: {
  language?: string;
  r: Routine;
  save: (r: Routine | null) => void;
}) {
  const [reps, setReps] = useState("");
  const [kg, setKg] = useState("");
  const [confirm, ask] = useState(false);
  const [camera, open] = useState(false);
  const [note, say] = useState("");
  const close = useCallback((reason?: string) => {
    open(false);
    say(reason ?? "Camera cancelled. No set saved.");
  }, []);
  const [swap, choose] = useState(false);
  const n = r.entries.length;
  const index = currentMove(r);
  const name = r.names[index];
  const replacements = swap ? alternatives(r) : [];
  const move = name && cameraMove(name);
  const target = r.targets?.[index]?.reps;
  const nextName = n + 1 < setOffset(r, index + 1) ? name : r.names[index + 1];
  const weighted = library.find((m) => m.name === name)?.equipment !== "Bodyweight";
  function apply(next: Routine) {
    say("");
    open(false);
    setReps("");
    setKg("");
    choose(false);
    ask(false);
    save(next);
  }
  return (
    <>
      {camera && move ? (
        <>
          <p>
            Set {n - setOffset(r, index) + 1} of {setsAt(r, index)} ·{" "}
            {nextName
              ? nextName === name
                ? "Another set next"
                : `Next up · ${nextName}`
              : "Last set"}
          </p>
          <SetCamera
            move={move}
            language={language}
            target={target}
            cancel={close}
            review={(count) => {
              open(false);
              setReps(String(count));
              say(`Camera counted ${count}. Correct the reps if needed, then save.`);
            }}
          />
        </>
      ) : (
        <div className="workout">
          <section>
            {name ? (
              <>
                <Rest until={r.until} skip={() => save({ ...r, until: 0 })} />
                <p className="set-position">
                  Exercise {index + 1} of {r.names.length} · Set {n - setOffset(r, index) + 1}{" "}
                  of {setsAt(r, index)}
                </p>
                {r.targets?.[index] && <p>Sheet target · {r.targets[index]?.reps} reps</p>}
                {move ? (
                  <div className="camera-start">
                    <button
                      type="button"
                      onClick={() => {
                        choose(false);
                        ask(false);
                        say("");
                        open(true);
                      }}
                    >
                      <Camera size={18} /> Train with camera
                    </button>
                    <small>
                      Video stays on device. MediaPipe sends usage metrics to Google. Review the
                      count before saving.
                    </small>
                  </div>
                ) : (
                  <small>
                    Log this exercise manually. Camera counting is unavailable for this
                    movement.
                  </small>
                )}
                {note && <p role="status">{note}</p>}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const next = record(r, Number(reps), weighted ? Number(kg) : 0, Date.now());
                    if (next !== r) apply(next);
                  }}
                >
                  <div className="routine-grid">
                    <label>
                      Reps
                      <input
                        required
                        inputMode="numeric"
                        type="number"
                        min="1"
                        max="999"
                        value={reps}
                        onChange={(e) => setReps(e.target.value)}
                      />
                    </label>
                    {weighted && (
                      <label>
                        Total kg (optional)
                        <input
                          type="number"
                          min="0"
                          max="1000"
                          inputMode="decimal"
                          step="any"
                          value={kg}
                          onChange={(e) => setKg(e.target.value)}
                        />
                      </label>
                    )}
                  </div>
                  <button className="log" type="submit">
                    Save set {n + 1}
                  </button>
                </form>
                <button type="button" aria-expanded={swap} onClick={() => choose(!swap)}>
                  {swap ? "Keep exercise" : "Switch exercise"}
                </button>
                {swap && !replacements.length && (
                  <p>No other exercises match this equipment and movement.</p>
                )}
                {name && replacements.length > 1 && (
                  <Alternative
                    key={JSON.stringify([name, replacements])}
                    name={name}
                    choices={replacements.map((m) => m.name)}
                  />
                )}
                {replacements.map((m) => (
                  <button
                    type="button"
                    className="move"
                    key={m.name}
                    onClick={() =>
                      apply({
                        ...r,
                        names: r.names.map((v, i) => (i === index ? m.name : v)),
                      })
                    }
                  >
                    {m.name} <ArrowUpRight size={18} />
                  </button>
                ))}
              </>
            ) : (
              <p>Today counts towards your week.</p>
            )}
            <div className="legend">
              <button
                type="button"
                disabled={!n}
                onClick={() => apply({ ...r, entries: r.entries.slice(0, -1), until: 0 })}
              >
                Undo last set
              </button>
              <button type="button" onClick={() => (confirm ? save(null) : ask(true))}>
                {confirm ? "Delete routine and sets" : "Reset routine"}
              </button>
            </div>
            {confirm && (
              <button type="button" onClick={() => ask(false)}>
                Cancel reset
              </button>
            )}
          </section>
          <section>
            <h2>Session order</h2>
            {r.names.map((move, i) => (
              <div
                key={move}
                className="move"
                aria-current={index === i ? "step" : undefined}
                data-done={i < index}
              >
                <strong>
                  {i < index && <Check aria-label="Complete" size={18} />}
                  {move}
                </strong>
                <span>
                  {Math.min(setsAt(r, i), Math.max(0, n - setOffset(r, i)))}/{setsAt(r, i)}
                </span>
              </div>
            ))}
            {n > 0 && (
              <>
                <h2>Set history</h2>
                {r.entries.map((e, i) => (
                  <div className="move" key={String(i + 1) + e.name}>
                    <span>
                      {i + 1}. {e.name}
                    </span>
                    <strong>
                      {e.reps} reps{e.kg > 0 ? ` · ${e.kg} kg` : ""}
                    </strong>
                  </div>
                ))}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
export default function RoutinePanel({
  clock,
  log,
  save,
}: {
  clock: Date;
  log: Log;
  save: (r: Routine | null) => void;
}) {
  const cloud = useCloud();
  const [profile] = useState(() => storedProfile(cloud));
  const r = today(log, clock).routine;
  const count = weekOf(clock).filter(
    (d) => dateKey(d) < dateKey(clock) && finished(log[dateKey(d)]),
  ).length;
  return (
    <section className="routine">
      <a href="#today">← Today</a>
      {r ? (
        <>
          <div className="kicker">
            {r.targets ? "Trainer’s sheet" : r.options.focus} · {r.entries.length} /{" "}
            {setOffset(r)} sets
          </div>
          <h1 aria-live="polite">{r.names[currentMove(r)] ?? "Routine complete"}</h1>
          <Progress label="Routine progress" value={r.entries.length} max={setOffset(r)} />
          <Completion
            workout={r.targets ? "Trainer’s sheet" : r.options.focus}
            clock={clock}
            log={log}
            sets={r.entries.length}
            target={setOffset(r)}
            exercises={new Set(r.entries.map((entry) => entry.name)).size}
            reps={r.entries.reduce((sum, entry) => sum + entry.reps, 0)}
          />
          <Active
            key={JSON.stringify([r.entries.length, r.names, r.targets])}
            language={profile?.language}
            r={r}
            save={save}
          />
        </>
      ) : (
        <Builder profile={profile} count={count} save={save} />
      )}
    </section>
  );
}

function Alternative({ name, choices }: { name: string; choices: string[] }) {
  const cloud = useCloud();
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  async function suggest() {
    wait(true);
    say("");
    try {
      const data = await assist(cloud, { action: "alternative", text: name, choices });
      if (!choices.includes(data.name)) throw Error("Choose an alternative below.");
      say(`Suggested · ${data.name}. Select it below to switch.`);
    } catch (error) {
      say(error instanceof Error ? error.message : "Choose an alternative below.");
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      <button type="button" disabled={busy} onClick={suggest}>
        Suggest a similar exercise
      </button>
      <small role="status">
        {busy ? (
          <Processing text="Comparing movements…" />
        ) : (
          message || "Sends only the exercise names to Sarvam."
        )}
      </small>
    </div>
  );
}
