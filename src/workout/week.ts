import { validRoutine } from "./routine";
import { initialSession, type Session, setCount } from "./session";

export type Log = Record<string, Session>;
export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function weekOf(date: Date) {
  const monday = date.getDate() - ((date.getDay() + 6) % 7);
  return Array.from(
    { length: 7 },
    (_, i) => new Date(date.getFullYear(), date.getMonth(), monday + i, 12),
  );
}
export function finished(s?: Session) {
  return (
    !!s &&
    (s.completed.length === (s.target ?? setCount) ||
      !!(s.routine && s.routine.entries.length === s.routine.names.length * s.routine.sets))
  );
}
function press(v: unknown) {
  return v === "bench" || v === "floor";
}
export function readLog(raw: unknown): Log {
  const log: Log = {};
  if (!raw || typeof raw !== "object") return log;
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || !value || !press(value.active)) continue;
    const target = value.target === undefined ? setCount : value.target;
    if (!Number.isInteger(target) || target < 1 || target > setCount) continue;
    if (
      Array.isArray(value.completed) &&
      value.completed.length <= target &&
      value.completed.every(press)
    ) {
      log[key] = {
        active: value.active,
        target,
        ...(validRoutine(value.routine) ? { routine: value.routine } : {}),
        completed: value.completed,
      };
    }
  }
  return log;
}
export function today(log: Log, date: Date) {
  return log[dateKey(date)] ?? initialSession;
}
