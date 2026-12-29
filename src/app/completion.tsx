import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dateKey, finished, type Log, weekOf } from "../workout/week";
import Achievement from "./achievement";
import Reflection from "./reflection";

export default function Completion({
  workout,
  clock,
  log,
  sets,
  target,
  exercises,
  reps,
}: {
  workout: string;
  clock: Date;
  log: Log;
  sets: number;
  target: number;
  exercises: number;
  reps?: number;
}) {
  // Only time an uninterrupted visit observed from before the first set.
  const start = useRef<number | null>(null);
  const [elapsed, setElapsed] = useState<number>();
  const done = sets === target;
  useEffect(() => {
    if (!sets) start.current = performance.now();
    if (done && start.current !== null)
      setElapsed(Math.floor((performance.now() - start.current) / 1000));
    else setElapsed(undefined);
  }, [sets, done]);
  if (!done) return null;
  const duration =
    elapsed === undefined
      ? undefined
      : `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
  const days = weekOf(clock).filter((day) => finished(log[dateKey(day)])).length;
  return (
    <div className="finish appear">
      <div className="finish-heading">
        <Check size={30} strokeWidth={3} aria-hidden="true" />
        {days} {days === 1 ? "day" : "days"} completed this week
      </div>
      <div className="finish-stats">
        <div>
          <strong>{exercises}</strong>
          {exercises === 1 ? "Exercise" : "Exercises"}
        </div>
        <div>
          <strong>{sets}</strong>
          {sets === 1 ? "Set" : "Sets"}
        </div>
        {reps !== undefined && (
          <div>
            <strong>{reps}</strong>Reps
          </div>
        )}
        {elapsed !== undefined && (
          <div>
            <strong>{duration}</strong>
            Elapsed
          </div>
        )}
      </div>
      <Achievement
        workout={workout}
        date={dateKey(clock)}
        exercises={exercises}
        sets={sets}
        reps={reps}
        duration={duration}
        days={days}
      />
      <Reflection day={dateKey(clock)} />
    </div>
  );
}
