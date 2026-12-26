"use client";

import { ArrowLeftRight, Check, Undo2 } from "lucide-react";
import { useReducer } from "react";
import { exercises, initialSession, setCount, updateSession } from "../workout/session";
import Coach from "./coach";
import Sunrise from "./sunrise";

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

export default function Workout() {
  const [session, dispatch] = useReducer(updateSession, initialSession);
  const { active, completed } = session;
  const target = session.target ?? setCount;
  const sets = Array.from({ length: target }, (_, i) => i + 1);
  const done = completed.length === target;
  const onBench = active === "bench";
  const current = Math.min(completed.length + 1, target);
  return (
    <main>
      <header>
        <Wordmark />
        <div className="tally" aria-live="polite" aria-atomic="true">
          {completed.length} / {target} {target === 1 ? "set" : "sets"}
          <div aria-hidden="true">
            {sets.map((n) => (
              <i key={n} className={n <= completed.length ? "filled" : ""} />
            ))}
          </div>
        </div>
      </header>
      <div className="workout">
        <section className="poster">
          <div className="kicker">Upper body</div>
          <h1 aria-live="polite">{done ? "Session complete" : exercises[active]}</h1>
          <Sunrise session={session} />
          <Coach session={session} dispatch={dispatch} />
        </section>
        <div className="details">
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
                  <li key={n} className={next ? "next" : ""}>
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
            <p>Refreshing or closing this page clears your sets.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
