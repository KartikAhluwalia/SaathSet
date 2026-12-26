import { useEffect, useRef, useState } from "react";
import { type Action, updateSession } from "../workout/session";
import { dateKey, type Log, readLog, today } from "../workout/week";

const key = "saathset.training.v1";
export function useWeek() {
  const [clock, setClock] = useState<Date | null>(null);
  const [log, setLog] = useState<Log>({});
  const current = useRef<Log>({});
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function refresh() {
      setClock(new Date());
      try {
        current.current = readLog(JSON.parse(localStorage.getItem(key) ?? "{}"));
        setLog(current.current);
      } catch {
        setTemporary(true);
      }
    }
    refresh();
    const timer = setInterval(() => setClock(new Date()), 30000);
    const tick = () => setClock(new Date());
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) refresh();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", tick);
    };
  }, []);
  function dispatch(action: Action | "reset") {
    const now = new Date();
    const day = dateKey(now);
    if (!clock || day !== dateKey(clock)) {
      setClock(now);
      return;
    }
    const next = { ...current.current };
    if (action === "reset") delete next[day];
    else next[day] = updateSession(today(next, now), action);
    current.current = next;
    setLog(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  return { clock, log, dispatch, temporary };
}
