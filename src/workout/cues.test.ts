import { expect, it } from "vitest";
import { cues, workoutCue } from "./cues";
import type { Session } from "./session";

it("distinguishes each direction of a swap, even before the first set", () => {
  expect(workoutCue({ active: "bench", completed: [] })).toBe("start");
  expect(workoutCue({ active: "floor", completed: [] })).toBe("floorStart");
  expect(workoutCue({ active: "floor", completed: ["bench"] })).toBe("swap");
  expect(workoutCue({ active: "bench", completed: ["floor"] })).toBe("back");
});

it("names the correct final station even after two different presses", () => {
  const mixed = ["bench", "floor"] as const;
  expect(workoutCue({ active: "floor", completed: mixed })).toBe("splitFloor");
  expect(workoutCue({ active: "bench", completed: mixed })).toBe("splitBench");
  expect(workoutCue({ active: "bench", completed: ["floor", "floor"] })).toBe("finishBench");
  expect(workoutCue({ active: "floor", completed: ["bench", "bench"] })).toBe("finishFloor");
});

it("summarises the presses actually logged, regardless of order", () => {
  const summary = (...completed: Session["completed"]) =>
    workoutCue({ active: "bench", completed });
  expect(summary("bench", "bench", "bench")).toBe("allBench");
  expect(summary("bench", "floor", "bench")).toBe("twoBench");
  expect(summary("floor", "floor", "bench")).toBe("twoFloor");
  expect(summary("floor", "bench", "floor")).toBe("twoFloor");
  expect(summary("floor", "floor", "floor")).toBe("allFloor");
});

it("has two distinct styles in each language for every reachable cue", () => {
  const stations = ["bench", "floor"] as const;
  const visit = (completed: Session["completed"]) => {
    for (const active of stations) {
      const cue = workoutCue({ active, completed });
      for (const language of ["en-IN", "hi-IN", "kn-IN"] as const) {
        const buddy = cues.buddy[cue][language];
        const calm = cues.calm[cue][language];
        expect(buddy.trim()).not.toBe("");
        expect(calm.trim()).not.toBe("");
        expect(buddy).not.toBe(calm);
      }
      if (completed.length < 3) visit([...completed, active]);
    }
  };
  visit([]);
});
