import { exercises } from "./session";
import { dateKey, finished, type Log, weekOf } from "./week";

export function report(clock: Date, log: Log, previous = false) {
  const anchor = new Date(clock);
  if (previous) anchor.setDate(anchor.getDate() - 7);
  const names = new Set<string>();
  const days = weekOf(anchor).map((date) => {
    const key = dateKey(date);
    const entry = key <= dateKey(clock) ? log[key] : undefined;
    for (const p of entry?.completed ?? []) names.add(exercises[p]);
    for (const e of entry?.routine?.entries ?? []) names.add(e.name);
    return {
      key,
      date,
      done: finished(entry),
      sets: (entry?.completed.length ?? 0) + (entry?.routine?.entries.length ?? 0),
    };
  });
  const label = (date: Date) =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return {
    days,
    start: days[0]?.key ?? dateKey(anchor),
    range: `${label(days[0]?.date ?? anchor)} – ${label(days[6]?.date ?? anchor)}`,
    sets: days.reduce((n, d) => n + d.sets, 0),
    finishedDays: days.filter((d) => d.done).length,
    moves: names.size,
  };
}
