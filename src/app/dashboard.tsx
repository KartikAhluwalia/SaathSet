import { ArrowUpRight, Camera, Check, ListChecks, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { Profile as Data } from "../workout/profile";
import { setOffset } from "../workout/routine";
import { exercises, setCount } from "../workout/session";
import { dateKey, finished, type Log, today, weekOf } from "../workout/week";
import { useCloud } from "./cloud";
import Profile from "./profile";
import { QuickLog, Welcome } from "./quick-log";
import Reflection from "./reflection";
import Sunrise from "./sunrise";
import WeeklyReport from "./weekly-report";

function ignore() {}
export default function Dashboard({
  clock,
  log,
  checkIn,
}: {
  clock: Date;
  log: Log;
  checkIn: () => void;
}) {
  const [profile, setProfile] = useState<Data | null>(null);
  const cloud = useCloud();
  const hour = clock.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const session = today(log, clock);
  const done = session.completed.length === (session.target ?? setCount);
  const routine = session.routine;
  const week = weekOf(clock);
  const count = week.filter((day) => finished(log[dateKey(day)])).length;
  const sets = session.completed.length;
  const total = session.target ?? setCount;
  const target = profile?.days;
  return (
    <div className="workout home">
      <section className="poster">
        <div className="kicker">Today</div>
        <h1>
          {greeting}
          {profile?.name ? (
            <>
              ,<br />
              <em>{profile.name}.</em>
            </>
          ) : (
            "."
          )}
        </h1>
        {!cloud && <Welcome />}
        <Sunrise session={session} daylight={Math.max(0, 1 - Math.abs(hour - 13) / 7)} />
      </section>
      <section className="daily" data-complete={done}>
        <div className="kicker">
          {done && <Check size={18} />}
          {done ? "Session complete" : sets ? "In progress" : "Today’s session"}
        </div>
        <h2>Upper body</h2>
        <div className="prescription">
          <strong>
            {done
              ? [...new Set(session.completed)].map((move) => exercises[move]).join(" + ")
              : exercises[session.active]}
          </strong>
          <span>
            {sets}/{total} {total === 1 ? "set" : "sets"}
          </span>
        </div>
        <a className="go" href="#train">
          {done ? "Review session" : sets ? "Resume workout" : "Start workout"}
          <ArrowUpRight />
        </a>
        {!done && sets === 0 && (
          <button type="button" className="adjust" onClick={checkIn}>
            <SlidersHorizontal size={18} />
            Check in before training
          </button>
        )}
        <div className="workout-options">
          <a className="routine-link" href="#form">
            <Camera size={18} /> Camera rep counter <ArrowUpRight size={18} />
          </a>
          <a className="routine-link" href="#routine">
            <ListChecks size={18} />
            {routine
              ? (routine.entries.length === setOffset(routine)
                  ? "Review routine"
                  : "Resume routine") +
                " · " +
                (routine.targets ? "Trainer’s sheet" : routine.options.focus)
              : "Build a routine"}{" "}
            <ArrowUpRight size={18} />
          </a>
        </div>
        {cloud && !routine && (
          <small>Import a trainer’s PDF or photo in the routine builder.</small>
        )}
      </section>
      <section className="tracker">
        <div className="week-title">
          <h2>This week</h2>
          <strong>
            {target
              ? `${count} / ${target} days`
              : `${count} ${count === 1 ? "day" : "days"} trained`}
          </strong>
        </div>
        <div className="week">
          {week.map((day) => {
            const key = dateKey(day);
            const entry = log[key];
            const complete = finished(entry);
            const started = entry?.completed.length || entry?.routine?.entries.length;
            const label = day.toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "short",
            });
            return (
              <div
                key={key}
                className={complete ? "trained" : started ? "started" : ""}
                aria-current={key === dateKey(clock) ? "date" : undefined}
              >
                <span>{day.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                <b
                  role="img"
                  aria-label={
                    label + (complete ? ", complete" : started ? ", in progress" : "")
                  }
                >
                  {complete ? <Check size={21} /> : day.getDate()}
                </b>
              </div>
            );
          })}
        </div>
        <div className="week-footer">
          <p className="weeknote">
            {target && count >= target
              ? "Weekly goal reached."
              : finished(session)
                ? "Today counts towards your week."
                : "Finish your session to mark a day."}
          </p>
          <WeeklyReport clock={clock} log={log} />
        </div>
      </section>
      <section className="tools" aria-label="Workout notes and profile">
        <QuickLog day={dateKey(clock)} owner={cloud?.journalOwner} />
        <Reflection day={dateKey(clock)} />
        <Profile
          onProfile={setProfile}
          language={profile?.language ?? "en-IN"}
          tone={profile?.tone ?? "buddy"}
          apply={ignore}
          quiet={ignore}
        />
      </section>
    </div>
  );
}
