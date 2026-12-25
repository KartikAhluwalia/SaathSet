import { expect, it } from "vitest";
import { initialSession, updateSession } from "./session";

it("starts on the bench with an empty log", () => {
  expect(initialSession).toEqual({ active: "bench", completed: [] });
});

it("can switch before any sets without logging a set", () => {
  expect(updateSession(initialSession, "swap")).toEqual({ active: "floor", completed: [] });
});

it("keeps completed sets when the bench becomes unavailable", () => {
  const first = updateSession(initialSession, "log");
  const swapped = updateSession(first, "swap");
  expect(first).toEqual({ active: "bench", completed: ["bench"] });
  expect(updateSession(swapped, "log").completed).toEqual(["bench", "floor"]);
});

it("can switch back without rewriting the log", () => {
  const floor = updateSession(initialSession, "swap");
  const logged = updateSession(floor, "log");
  expect(updateSession(logged, "swap")).toEqual({ active: "bench", completed: ["floor"] });
});

it("ignores extra taps after all three sets", () => {
  const one = updateSession(initialSession, "log");
  const two = updateSession(one, "log");
  const done = updateSession(two, "log");
  expect(done.completed).toHaveLength(3);
  expect(updateSession(done, "log")).toBe(done);
  expect(updateSession(done, "swap")).toBe(done);
});

it("undo only removes the most recent set and keeps the selected equipment", () => {
  const one = updateSession(initialSession, "log");
  const floor = updateSession(one, "swap");
  const two = updateSession(floor, "log");
  expect(updateSession(two, "undo")).toEqual(floor);
  expect(updateSession(floor, "undo")).toEqual({ active: "floor", completed: [] });
  expect(updateSession(initialSession, "undo")).toBe(initialSession);
});
