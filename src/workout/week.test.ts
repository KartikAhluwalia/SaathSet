import { expect, it } from "vitest";
import { dateKey, finished, readLog, today, weekOf } from "./week";

it("uses local Monday to Sunday, including over New Year", () => {
  const week = weekOf(new Date(2027, 0, 3, 23, 59)).map(dateKey);
  expect(week[0]).toBe("2026-12-28");
  expect(week[6]).toBe("2027-01-03");
});
it("rejects corrupt logs and recognises shortened sessions", () => {
  const log = readLog({
    "2026-12-26": { target: 1, completed: ["floor"], active: "floor" },
    "2026-12-27": { target: 1, completed: ["floor", "bench"], active: "bench" },
    "2026-12-28": { active: "bench", completed: ["bad"] },
  });
  expect(Object.keys(log)).toHaveLength(1);
  expect(finished(today(log, new Date(2026, 11, 26)))).toBe(true);
  expect(today(log, new Date(2026, 11, 27)).completed).toHaveLength(0);
});
