import { expect, it } from "vitest";
import { readFields, readProfile } from "./profile";

it("drops invented fields and invalid ranges", () => {
  expect(
    readFields({ days: 8, minutes: -1, language: "constructor", age: 21, name: "  Asha " }),
  ).toEqual({ name: "Asha" });
  expect(readFields({ days: 2.5, minutes: 241, goal: "none" })).toBeNull();
});
it("only restores complete preferences", () => {
  expect(readProfile({ days: 3 })).toBeNull();
  const p = { days: 4, minutes: 45, goal: "Build muscle", language: "hi-IN", tone: "buddy" };
  expect(readProfile(p)).toEqual({ ...p, name: "" });
});
