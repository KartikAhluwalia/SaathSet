import { expect, it } from "vitest";
import { cameraCue, cameraMove, counter, type Move, type Point } from "./motion";

function sample(move: Move, away: boolean, right = false) {
  const p: Point[] = [];
  if (move === "jack") {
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
for (const move of ["squat", "curl", "jack"] as const) {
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
