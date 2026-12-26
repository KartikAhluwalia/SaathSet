import { expect, it } from "vitest";
import { interpret } from "./commands";
import { initialSession, updateSession } from "./session";

it("maps a translated or Hinglish command to the requested equipment", () => {
  const one = updateSession(initialSession, "log");
  const floor = updateSession(one, "swap");
  for (const text of ["The bench is busy.", "Bench busy hai!", "Switch to the floor."]) {
    expect(interpret(text, one)).toBe("swap");
    expect(interpret(text, floor)).toBe("unchanged");
  }
  expect(interpret("Back to the bench", floor)).toBe("swap");
});
it("rejects negated, ambiguous and unrelated instructions", () => {
  for (const text of [
    "don't log set",
    "bench is not busy",
    "set done and undo",
    "",
    "I feel tired",
    "bench busy?",
  ]) {
    expect(interpret(text, initialSession)).toBe("unknown");
  }
});
it("logs and undoes only within session limits", () => {
  expect(interpret("Set done.", initialSession)).toBe("log");
  expect(interpret("Undo last set", initialSession)).toBe("empty");
  const done = { active: "bench", completed: ["bench", "floor", "bench"] } as const;
  expect(interpret("log set", done)).toBe("complete");
  expect(interpret("undo last set", done)).toBe("undo");
});

it("recognises completion variants once after a low energy adjustment", () => {
  const short = updateSession(initialSession, { active: "bench", target: 1 });
  for (const phrase of [
    "Set complete",
    "The set is complete.",
    "My set’s done!",
    "Set completed.  ",
    "I've finished the set.",
    "Set complete ho gaya",
    "सेट पूरा हो गया है।",
  ]) {
    expect(interpret(phrase, short)).toBe("log");
    expect(interpret(phrase, updateSession(short, "log"))).toBe("complete");
  }
  for (const phrase of [
    "Set is not complete",
    "Set complete?",
    "I feel tired and the set is incomplete",
    "Don't mark the set complete",
  ]) {
    expect(interpret(phrase, short)).toBe("unknown");
  }
});
