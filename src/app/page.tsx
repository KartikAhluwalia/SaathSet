"use client";

import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Dumbbell,
  House,
  Undo2,
  Users,
  Utensils,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { exercises, setCount } from "../workout/session";
import { dateKey, today } from "../workout/week";
import Account from "./account";
import { useCloud } from "./cloud";
import Coach from "./coach";
import Completion from "./completion";
import Dashboard from "./dashboard";
import { clearGuest, storageFailure, writable } from "./device";
import Sunrise from "./sunrise";
import ThemePicker from "./theme-picker";
import { useWeek } from "./use-week";

const loading = () => <p role="status">Opening…</p>;
const Family = dynamic(() => import("./family"), { loading });
const FormCoach = dynamic(() => import("./form-coach"), { loading });
const Kitchen = dynamic(() => import("./kitchen"), { loading });
const RoutinePanel = dynamic(() => import("./routine-panel"), { loading });
const numeral = (number: number) => String(number).padStart(2, "0");

function Wordmark() {
  return (
    <div className="wordmark">
      <svg
        width="40"
        height="32"
        viewBox="0 0 46 36"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
      >
        <g transform="translate(11 0) skewX(-16)">
          <path d="M33 4H10a9 9 0 0 0 0 18h11a2 2 0 0 1 0 4H-1" />
          <path d="M33 11H10a2 2 0 0 0 0 4h11a9 9 0 0 1 0 18H-1" />
        </g>
      </svg>
      SaathSet
    </div>
  );
}

export default function Page() {
  return (
    <Account>
      <Workout />
    </Account>
  );
}
function Workout() {
  const cloud = useCloud();
  const { clock, log, temporary, dispatch } = useWeek();
  const [routine, setRoutine] = useState(false);
  const [train, setTrain] = useState(false);
  const [camera, setCamera] = useState(false);
  const [meals, setMeals] = useState(false);
  const [family, setFamily] = useState("");
  const [checkIn, setCheckIn] = useState(false);
  const [reset, setReset] = useState(false);
  useEffect(() => {
    function change(event?: HashChangeEvent) {
      if (event) document.querySelector("main")?.focus({ preventScroll: true });
      setCamera(location.hash === "#form");
      setMeals(location.hash === "#meals");
      setFamily(/^#family(=|$)/.test(location.hash) ? location.hash : "");
      setRoutine(location.hash === "#routine");
      setTrain(location.hash === "#train");
      setReset(false);
      setCheckIn(false);
      window.scrollTo(0, 0);
    }
    change();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  if (!clock)
    return (
      <main>
        <header>
          <Wordmark />
        </header>
      </main>
    );
  const session = today(log, clock);
  const { active, completed } = session;
  const target = session.target ?? setCount;
  const sets = Array.from({ length: target }, (_, i) => i + 1);
  const done = completed.length === target;
  const onBench = active === "bench";
  const current = Math.min(completed.length + 1, target);
  return (
    <main tabIndex={-1}>
      <header>
        <Wordmark />
        <div className="header-actions">
          {train ? (
            <div className="tally" aria-live="polite" aria-atomic="true">
              {completed.length} / {target} {target === 1 ? "set" : "sets"}
              <div aria-hidden="true">
                {sets.map((n) => (
                  <i key={n} className={n <= completed.length ? "filled" : ""} />
                ))}
              </div>
            </div>
          ) : (
            <span className="dateline">
              {clock.toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </span>
          )}
          <ThemePicker />
        </div>
      </header>
      {temporary && (
        <p role="alert">Storage unavailable. This workout may disappear on refresh.</p>
      )}
      {camera ? (
        <FormCoach />
      ) : meals ? (
        <Kitchen />
      ) : family ? (
        <Family key={family} hash={family} clock={clock} log={log} />
      ) : routine ? (
        <RoutinePanel
          key={dateKey(clock)}
          clock={clock}
          log={log}
          save={(r) => dispatch({ routine: r })}
        />
      ) : !train ? (
        <Dashboard
          clock={clock}
          log={log}
          checkIn={() => {
            document.querySelector("main")?.focus({ preventScroll: true });
            setTrain(true);
            setCheckIn(true);
            history.pushState(null, "", "#train");
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <div className="workout" key={dateKey(clock)}>
          <section className="poster">
            <div className="kicker">Upper body</div>
            <h1 aria-live="polite">{done ? "Session complete" : exercises[active]}</h1>
            <Sunrise session={session} />
            <Coach
              checkIn={checkIn && !done && completed.length === 0}
              session={session}
              dispatch={(action) => {
                setCheckIn(false);
                dispatch(action);
              }}
            />
          </section>
          <div className="details">
            <Completion
              workout="Upper body"
              clock={clock}
              log={log}
              sets={completed.length}
              target={target}
              exercises={new Set(completed).size}
            />
            <div className="controls">
              <button
                type="button"
                className="log"
                onClick={() => dispatch("log")}
                disabled={done}
              >
                <Check strokeWidth={3} size={24} />
                {done ? "Complete" : `Log set ${current}`}
              </button>
              {!done && (
                <button type="button" className="swap" onClick={() => dispatch("swap")}>
                  <ArrowLeftRight size={18} strokeWidth={2.4} />
                  {onBench ? "Bench busy? Switch to floor" : "Switch back to bench"}
                </button>
              )}
            </div>
            <a className="routine-link" href="#form">
              Camera rep counter <ArrowUpRight size={18} />
            </a>
            <section className="history">
              <div className="legend">
                <h2>Set log</h2>
                <button
                  type="button"
                  onClick={() => dispatch("undo")}
                  disabled={!completed.length}
                >
                  <Undo2 size={17} />
                  Undo last set
                </button>
              </div>
              <ol>
                {sets.map((n) => {
                  const recorded = completed[n - 1];
                  const next = !done && n === current;
                  return (
                    <li
                      key={n}
                      className={next ? "next" : recorded ? "recorded" : ""}
                      aria-current={next ? "step" : undefined}
                    >
                      <span className="ordinal">{numeral(n)}</span>
                      {recorded || next ? (
                        <span>{exercises[recorded ?? active]}</span>
                      ) : (
                        <span className="guide" aria-hidden="true" />
                      )}
                      {recorded ? (
                        <Check aria-label="Logged" size={20} strokeWidth={3} />
                      ) : (
                        <span className="state">{next ? "Up next" : "Pending"}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p>
                {cloud
                  ? "Reload on another device to see saved sets."
                  : temporary
                    ? "Temporary session."
                    : "Today’s sets are saved on this browser."}
              </p>
              {(completed.length > 0 || target !== setCount || !onBench) &&
                (reset ? (
                  <div className="legend">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch("reset");
                        setReset(false);
                      }}
                    >
                      Clear today’s sets
                    </button>
                    <button type="button" onClick={() => setReset(false)}>
                      Keep sets
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setReset(true)}>
                    Reset session
                  </button>
                ))}
            </section>
          </div>
        </div>
      )}
      {!cloud && <GuestData temporary={temporary} />}
      <nav className="dock" aria-label="Main">
        <a
          href="#today"
          aria-current={!train && !family && !meals && !camera && !routine ? "page" : undefined}
        >
          <House size={20} />
          Today
        </a>
        <a href="#train" aria-current={train || camera || routine ? "page" : undefined}>
          <Dumbbell size={20} />
          Train
        </a>
        <a href="#meals" aria-current={meals ? "page" : undefined}>
          <Utensils size={20} />
          Meals
        </a>
        <a href="#family" aria-current={family ? "page" : undefined}>
          <Users size={20} />
          Family
        </a>
      </nav>
    </main>
  );
}

function GuestData({ temporary }: { temporary: boolean }) {
  const [available, setAvailable] = useState(writable);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const fail = () => setAvailable(false);
    window.addEventListener(storageFailure, fail);
    return () => window.removeEventListener(storageFailure, fail);
  }, []);
  function clear() {
    if (
      !window.confirm(
        "Delete all guest workouts, meals, recipes, profile, notes and preferences on this device? This also resets the device theme. Account data stays separate.",
      )
    )
      return;
    try {
      clearGuest();
      window.location.reload();
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="guest-data">
      <small>
        {failed
          ? "Couldn’t clear all guest data. Check browser storage."
          : available && !temporary
            ? "Your progress is saved on this device. Sign in to sync across devices."
            : "Browser storage unavailable. Changes may be temporary."}
      </small>
      <button className="delete-guest" type="button" onClick={clear}>
        Delete guest data
      </button>
    </div>
  );
}
