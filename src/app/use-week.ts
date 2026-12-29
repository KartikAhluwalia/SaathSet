import { useEffect, useRef, useState } from "react";
import type { Routine } from "../workout/routine";
import { type Action, initialSession, updateSession } from "../workout/session";
import { dateKey, type Log, readLog, today } from "../workout/week";
import { useCloud } from "./cloud";
import { guestKeys, storeLocal } from "./device";

const key = guestKeys.training;
export function useWeek() {
  const cloud = useCloud();
  const [clock, setClock] = useState<Date | null>(null);
  const [log, setLog] = useState<Log>({});
  const current = useRef<Log>({});
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function refresh() {
      setClock(new Date());
      try {
        current.current = cloud
          ? cloud.log
          : readLog(JSON.parse(localStorage.getItem(key) ?? "{}"));
        setLog(current.current);
      } catch {
        setTemporary(true);
      }
    }
    refresh();
    const timer = setInterval(() => setClock(new Date()), 30000);
    const tick = () => setClock(new Date());
    function sync(event: StorageEvent) {
      if (!cloud && (event.key === key || event.key === null)) refresh();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", tick);
    };
  }, [cloud]);
  function dispatch(action: Action | "reset" | { routine: Routine | null }) {
    const now = new Date();
    const day = dateKey(now);
    if (!clock || day !== dateKey(clock)) {
      setClock(now);
      return;
    }
    const next = { ...current.current };
    const existing = today(next, now);
    if (typeof action === "object" && "routine" in action)
      next[day] = { ...existing, ...action };
    else if (action === "reset" && existing.routine)
      next[day] = { ...initialSession, routine: existing.routine };
    else if (action === "reset") delete next[day];
    else next[day] = updateSession(today(next, now), action);
    current.current = next;
    setLog(next);
    try {
      if (cloud) cloud.saveDay(day, next[day]);
      else storeLocal(key, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  return { clock, log, dispatch, temporary };
}
