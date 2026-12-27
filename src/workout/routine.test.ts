import { expect, it } from "vitest";
import {
  alternatives,
  build,
  defaults,
  fields,
  focuses,
  gear,
  library,
  record,
  validRoutine,
} from "./routine";
import { finished, readLog } from "./week";

const base = defaults(null, 0);
it("keeps a substitute available for every focus and equipment selection", () => {
  expect(new Set(library.map((m) => m.name)).size).toBe(library.length);
  for (const equipment of gear)
    for (const focus of focuses) {
      const r = build({ ...base, minutes: 60, equipment, focus, place: "Gym" });
      expect(validRoutine(r)).toBe(true);
      expect(alternatives(r).length).toBeGreaterThan(0);
    }
});
it("limits a short bodyweight routine and counts its day without changing the press log", () => {
  const r = build({ ...base, minutes: 3 });
  expect(record(r, 0, 0, 0)).toBe(r);
  const done = record(r, 10, 0, 1);
  expect(done.until).toBe(0);
  expect(record(done, 10, 0, 1)).toBe(done);
  const row = readLog({ "2026-12-27": { active: "bench", completed: [], routine: done } })[
    "2026-12-27"
  ];
  expect(finished(row)).toBe(true);
  expect(row?.completed).toEqual([]);
});
it("ignores unknown model choices and rejects malformed history", () => {
  expect(fields({ focus: "Legs", level: "magic", minutes: 1000 })).toEqual({ focus: "Legs" });
  expect(validRoutine({ ...build(base), entries: [{}] })).toBe(false);
});
it("uses the saved weekly schedule and reduces sets on easy days", () => {
  const o = defaults(
    {
      days: 5,
      minutes: 45,
      name: "Test",
      tone: "calm",
      language: "hi-IN",
      goal: "Build muscle",
    },
    1,
  );
  expect(o.focus).toBe("Lower body");
  expect(build({ ...o, easy: true }).sets).toBeLessThan(build(o).sets);
});
