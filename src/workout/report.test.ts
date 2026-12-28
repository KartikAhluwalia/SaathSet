import { expect, it } from "vitest";
import { report } from "./report";
import type { Log } from "./week";

const clock = new Date(2026, 11, 29);
const log: Log = {
  "2026-12-27": { active: "bench", completed: ["bench"] },
  "2026-12-28": { active: "floor", completed: ["bench", "floor", "floor"] },
  "2026-12-29": {
    active: "bench",
    completed: [],
    routine: {
      entries: [{ name: "Bicep curl", kg: 4, reps: 10 }],
      names: ["Bicep curl"],
      sets: 2,
      until: 0,
      options: {
        focus: "Pull",
        level: "Beginner",
        equipment: "Dumbbells",
        place: "Home",
        minutes: 10,
        easy: false,
      },
    },
  },
  "2026-12-30": { active: "floor", completed: ["floor"] },
};
it("counts partial routine sets but excludes future entries", () => {
  expect(report(clock, log)).toMatchObject({
    sets: 4,
    finishedDays: 1,
    moves: 3,
    start: "2026-12-28",
  });
});
it("separates Sunday from Monday", () => {
  expect(report(clock, log, true)).toMatchObject({
    sets: 1,
    finishedDays: 0,
    start: "2026-12-21",
  });
});
