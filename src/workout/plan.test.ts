import { expect, it } from "vitest";
import { interpret } from "./commands";
import { workoutCue } from "./cues";
import { parseConstraints, suggest } from "./plan";
import { initialSession, updateSession } from "./session";

it("does not accept invented equipment, empty or invalid constraints", () => {
  for (const data of [
    null,
    {},
    { minutes: -2, energy: "low", equipment: "bench" },
    { minutes: null, energy: "unknown", equipment: "keep" },
    { minutes: 10, energy: "low", equipment: "machine" },
  ])
    expect(parseConstraints(data)).toBeNull();
});
it("limits remaining sets by time without expanding the original session", () => {
  const plan = (minutes: number) =>
    suggest(initialSession, { minutes, energy: "usual", equipment: "keep" });
  expect([5, 15, 40].map((n) => plan(n).remaining)).toEqual([1, 2, 3]);
  expect(updateSession(initialSession, { target: 4, active: "bench" })).toBe(initialSession);
});
it("keeps previously logged sets and makes a short session finish and undo correctly", () => {
  const one = updateSession(initialSession, "log");
  const plan = suggest(one, { minutes: 15, energy: "low", equipment: "floor" });
  expect(plan).toEqual({ active: "floor", remaining: 1, target: 2 });
  const shorter = updateSession(one, plan);
  expect(workoutCue(shorter)).toBe("shortFloor");
  const done = updateSession(shorter, "log");
  expect(done.completed).toEqual(["bench", "floor"]);
  expect(workoutCue(done)).toBe("shortDone");
  expect(interpret("set done", done)).toBe("complete");
  expect(updateSession(done, "undo")).toEqual(shorter);
  expect(updateSession(one, { active: "floor", target: 1 })).toBe(one);
});
