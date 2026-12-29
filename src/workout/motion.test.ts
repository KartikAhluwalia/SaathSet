import { expect, it } from "vitest";
import { cameraCue, cameraMove, counter, type Move, observe, type Point } from "./motion";
import { defaults, record } from "./routine";
import { fromSheet, readRows } from "./sheet";
import { finished, readLog } from "./week";

function sample(move: Move, away: boolean, right = false) {
  const p: Point[] = [];
  if (move === "push" || move === "wall") {
    const offset = Number(right);
    const set = (id: number, x: number, y: number) => {
      p[id + offset] = move === "push" ? { x, y } : { x: y, y: x };
    };
    set(11, 0.3, away ? 0.55 : 0.3);
    set(13, away ? 0.45 : 0.3, 0.55);
    set(15, 0.3, 0.8);
    set(23, 0.7, away ? 0.55 : 0.35);
  } else if (move === "press" || move === "lift") {
    for (const side of [0, 1]) {
      const x = side ? 0.6 : 0.4;
      if (move === "press") {
        const hand = away ? x : side ? 0.8 : 0.2;
        p[11 + side] = { x, y: 0.55 };
        p[13 + side] = { x: hand, y: away ? 0.32 : 0.6 };
        p[15 + side] = { x: hand, y: away ? 0.1 : 0.4 };
      } else {
        p[11 + side] = { x, y: 0.2 };
        p[23 + side] = { x, y: 0.5 };
        p[25 + side] = { x, y: away && side === Number(right) ? 0.51 : 0.74 };
      }
    }
  } else if (move === "jack") {
    for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const wide = away && i >= 27;
      p[i] = {
        x: 0.5 + (i % 2 ? -1 : 1) * (wide ? 0.25 : 0.1),
        y: away && (i === 15 || i === 16) ? 0.1 : i / 30,
      };
    }
  } else {
    const i = (move === "curl" ? 11 : 23) + Number(right);
    p[i] = { x: 0.4, y: 0.2 };
    p[i + 2] = { x: 0.4, y: 0.5 };
    p[i + 4] = away ? { x: 0.6, y: 0.3 } : { x: 0.4, y: 0.8 };
  }
  return p;
}
for (const move of ["squat", "curl", "jack", "push", "wall", "press", "lift"] as const) {
  it(`${move} requires a complete stable cycle`, () => {
    const tick = counter(move);
    let t = 0;
    const frame = (a: boolean) => {
      t += 120;
      return tick(sample(move, a), 1, t).reps;
    };
    for (const a of [true, true, false, false, true, false, false, true, true, false])
      expect(frame(a)).toBe(0);
    expect(frame(false)).toBe(1);
    expect(frame(false)).toBe(1);
  });
}
it("a missing joint breaks a repetition", () => {
  const tick = counter("curl");
  for (const t of [0, 120, 240, 360]) tick(sample("curl", t >= 240, true), 1, t);
  expect(tick([], 1, 480).gaps).toBe(1);
  tick(sample("curl", false, true), 1, 600);
  expect(tick(sample("curl", false, true), 1, 720).reps).toBe(0);
});
for (const [delay, expected] of [
  [240, 1],
  [400, 0],
] as const) {
  it(`squat after a ${delay}ms gap counts ${expected}`, () => {
    const tick = counter("squat");
    const standing = sample("squat", false);
    const bent = sample("squat", false);
    bent[23] = { x: 0.2, y: 0.48 };
    for (const t of [0, 120, 240, 360]) tick(t < 240 ? standing : bent, 1, t);
    const missing = tick(standing.slice(0, 27), 1, 480);
    expect(missing.detail).toContain("ankle");
    expect(missing.gaps).toBe(1);
    tick(standing, 1, 360 + delay);
    expect(tick(standing, 1, 480 + delay).reps).toBe(expected);
  });
}
it("maps only supported movements and keeps unrelated curls manual", () => {
  expect(
    [
      "Bodyweight squat",
      "Goblet squat",
      "Hammer curl",
      "Bicep curl",
      "Jumping jack",
      "Seated leg curl",
      "Glute bridge",
    ].map(cameraMove),
  ).toEqual(["squat", "squat", "curl", "curl", "jack", undefined, undefined]);
});
it("uses target milestones without inventing targets for ordinary routines", () => {
  expect(cameraCue(4, undefined, "rep")).toBe("rep");
  expect(cameraCue(4, 8, "rep")).toBe("halfway");
  expect(cameraCue(6, 8, "rep")).toBe("twoMore");
  expect(cameraCue(6, 8, "frame")).toBe("frame");
  expect(cameraCue(8, 8, "rep")).toBe("targetMet");
});

it("maps the new routine variants to the matching motion", () => {
  expect(
    [
      "Push-up",
      "Kneeling push-up",
      "Wall push-up",
      "Standing dumbbell press",
      "Seated shoulder press",
      "Standing knee lift",
      "Dumbbell bench press",
    ].map(cameraMove),
  ).toEqual(["push", "push", "wall", "press", "press", "lift", undefined]);
});
for (const move of ["push", "wall", "press", "lift"] as const) {
  it(`${move} loses a partial rep when a required joint disappears`, () => {
    const tick = counter(move);
    const start = sample(move, false, true),
      end = sample(move, true, true);
    for (const t of [0, 120, 240, 360]) tick(t < 240 ? start : end, 4 / 3, t);
    const missing = end.slice();
    missing[move === "lift" ? 26 : 16] = { x: 0.5, y: 0.5, visibility: 0.1 };
    expect(tick(missing, 4 / 3, 480).gaps).toBe(1);
    tick(start, 4 / 3, 600);
    expect(tick(start, 4 / 3, 720).reps).toBe(0);
  });
}
it("rejects a one-arm press and shallow knee lift", () => {
  const press = sample("press", true);
  const low = sample("press", false);
  press[14] = low[14] as Point;
  press[16] = low[16] as Point;
  expect(observe("press", press, 1).phase).toBe("between");
  const lift = sample("lift", true);
  lift[25] = { x: 0.4, y: 0.61 };
  expect(observe("lift", lift, 1).phase).toBe("between");
});
it("counts alternating lifts separately after returning to standing", () => {
  const tick = counter("lift");
  let t = 0;
  for (const right of [false, true]) {
    for (const away of [false, false, true, true, false, false]) {
      t += 120;
      tick(sample("lift", away, right), 1, t);
    }
  }
  expect(tick(sample("lift", false), 1, t + 120).reps).toBe(2);
});
it("distinguishes wall and floor positions and ignores shallow push-ups", () => {
  expect(observe("push", sample("wall", false), 1).phase).toBe("lost");
  expect(observe("wall", sample("push", false), 1).phase).toBe("lost");
  const partial = sample("push", false);
  partial[13] = { x: 0.4, y: 0.55 };
  expect(observe("push", partial, 1).phase).toBe("between");
});

it("maps plural presses from a sheet through a counted cycle and saved routine", () => {
  const routine = fromSheet(
    readRows([{ name: "Standing dumbbell presses", sets: 1, reps: 1 }]),
    defaults(null, 0),
  );
  if (!routine) throw Error("Unmapped sheet");
  const move = cameraMove(routine.names[0] ?? "");
  expect(move).toBe("press");
  expect(cameraMove("Dumbbell bench press")).toBeUndefined();
  if (!move) throw Error();
  const tick = counter(move);
  let reps = 0;
  for (const [i, away] of [false, false, true, true, false, false].entries())
    reps = tick(sample(move, away), 1, (i + 1) * 120).reps;
  expect(reps).toBe(1);
  const day = "2026-12-29";
  const log = {
    [day]: { active: "bench", completed: [], routine: record(routine, reps, 5, 1000) },
  };
  const saved = readLog(JSON.parse(JSON.stringify(log)))[day];
  expect(saved?.routine?.entries[0]?.reps).toBe(1);
  expect(finished(saved)).toBe(true);
});
