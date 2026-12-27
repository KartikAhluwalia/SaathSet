import { expect, it } from "vitest";
import { currentMove, defaults, record, setOffset, validRoutine } from "./routine";
import { fromSheet, readRows } from "./sheet";

const options = defaults(null, 0);
const rows = readRows([
  { name: "Push-ups", sets: 1, reps: 10 },
  { name: "Goblet squat", sets: 2, reps: 8 },
]);
it("advances across unequal set counts and validates saved targets", () => {
  const plan = fromSheet(rows, options);
  if (!plan) throw Error();
  expect(plan.options.equipment).toBe("Dumbbells");
  expect(setOffset(plan)).toBe(3);
  const r = record(plan, 9, 0, 0);
  expect(currentMove(r)).toBe(1);
  const done = record(record(r, 7, 4, 1), 8, 4, 2);
  expect(done.until).toBe(0);
  expect(validRoutine(done)).toBe(true);
  expect(validRoutine({ ...done, targets: [] })).toBe(false);
  expect(currentMove({ ...done, entries: done.entries.slice(0, -1) })).toBe(1);
});
it("never guesses unknown movements or ranges", () => {
  for (const change of [{ name: "Other" }, { sets: "0" }, { reps: "6-8" }, { sets: "5" }]) {
    expect(
      fromSheet(
        rows.map((row) => ({ ...row, ...change })),
        options,
      ),
    ).toBeNull();
  }
  expect(fromSheet([...rows, ...rows], options)).toBeNull();
  expect(readRows(Array(10).fill({ name: "Other" }))).toHaveLength(6);
});
it("recognizes plural curl and jack names in an imported workout", () => {
  const plan = fromSheet(
    readRows([
      { name: "Dumbbell biceps curls", sets: 2, reps: 8 },
      { name: "Jumping jacks", sets: 1, reps: 10 },
    ]),
    options,
  );
  expect(plan?.names).toEqual(["Bicep curl", "Jumping jack"]);
});
