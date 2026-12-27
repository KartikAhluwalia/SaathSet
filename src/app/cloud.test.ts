import { expect, test } from "vitest";
import { type Sync, writeQueue } from "./cloud";

test("failed writes stay ahead of later edits on retry", async () => {
  const calls: string[] = [];
  const states: Sync[] = [];
  const queue = writeQueue((s) => states.push(s));
  queue.add(async () => {
    calls.push("log");
    return { error: calls.length === 1 };
  });
  queue.add(async () => {
    calls.push("undo");
    return { error: null };
  });
  await Promise.resolve();
  expect(calls).toEqual(["log"]);
  expect(states.at(-1)).toBe("Unsaved");
  await queue.retry();
  expect(calls).toEqual(["log", "log", "undo"]);
  expect(states.at(-1)).toBe("Saved");
});
test("offline writes survive until retry in this tab", async () => {
  let attempts = 0;
  const queue = writeQueue(() => {});
  queue.add(async () => {
    if (++attempts === 1) throw Error("offline");
    return { error: null };
  });
  await Promise.resolve();
  await queue.retry();
  await queue.retry();
  expect(attempts).toBe(2);
});
