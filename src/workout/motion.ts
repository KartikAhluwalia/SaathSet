export const moves = {
  squat: [
    "Squats",
    "Stand sideways. Step back until your hip, knee and ankle are visible. Start standing, squat, then stand again.",
  ],
  curl: ["Bicep curls", "Side view · keep your shoulder, elbow and wrist in frame."],
  jack: ["Jumping jacks", "Front view · leave room for both hands and feet."],
  push: [
    "Push-ups",
    "Side view · show your shoulder, elbow, wrist and hip. Start with arms extended, lower, then press back up. Kneeling push-ups count too.",
  ],
  wall: [
    "Wall push-ups",
    "Side view · keep your upper body and hands on the wall visible. Start with arms extended, bend, then press back.",
  ],
  press: [
    "Shoulder presses",
    "Front view · leave space above both hands. Start at shoulder height, press both arms overhead, then lower. Seated or standing.",
  ],
  lift: [
    "Standing knee lifts",
    "Front view · show both shoulders, hips and knees. Lift one knee toward hip height, then lower it. Each side counts as one rep.",
  ],
} as const;
export type Move = keyof typeof moves;
export type Point = { x: number; y: number; visibility?: number };
export type Phase = "home" | "away" | "between" | "lost";
export type Observation = { phase: Phase; points: number[]; detail: string };
const lost: Observation = { phase: "lost", points: [], detail: "Move into view" };
const sideJoints = {
  squat: [23, 25, 27],
  curl: [11, 13, 15],
  push: [11, 13, 15, 23],
  wall: [11, 13, 15, 23],
  jack: null,
  press: null,
  lift: null,
} satisfies Record<Move, number[] | null>;

function jointAngle(first: Point, pivot: Point, last: Point, ratio: number) {
  const ax = (first.x - pivot.x) * ratio,
    ay = first.y - pivot.y;
  const bx = (last.x - pivot.x) * ratio,
    by = last.y - pivot.y;
  if (Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) < 0.045) return null;
  return Math.round(
    (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI,
  );
}
export function observe(move: Move, pose: Point[], ratio: number, side = 0): Observation {
  const visible = (i: number) => {
    const p = pose[i];
    return !!p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && (p.visibility ?? 1) >= 0.6;
  };
  const at = (i: number) => pose[i] as Point;
  if (move === "jack") {
    const points = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    if (!points.every(visible)) return lost;
    const width = Math.abs(at(11).x - at(12).x);
    if (width * ratio < 0.05) return lost;
    const spread = Math.abs(at(27).x - at(28).x) / width;
    const high = at(15).y < at(11).y && at(16).y < at(12).y;
    const low = at(15).y > at(13).y && at(16).y > at(14).y;
    return {
      points,
      phase: high && spread > 1.35 ? "away" : low && spread < 1.1 ? "home" : "between",
      detail: high ? "Hands up" : low ? "Hands down" : "Moving",
    };
  }
  if (move === "press") {
    const points = [11, 12, 13, 14, 15, 16];
    if (!points.every(visible)) return lost;
    const width = Math.abs(at(11).x - at(12).x);
    if (width * ratio < 0.05) return lost;
    const arm = (side: number) => {
      const shoulder = at(11 + side),
        elbow = at(13 + side),
        wrist = at(15 + side);
      const angle = jointAngle(shoulder, elbow, wrist, ratio);
      if (angle === null) return "lost";
      if (wrist.y >= elbow.y) return "between";
      if (angle >= 150 && elbow.y < shoulder.y && wrist.y < shoulder.y - width * ratio * 0.75)
        return "away";
      if (
        angle <= 120 &&
        elbow.y >= shoulder.y - width * ratio * 0.25 &&
        wrist.y <= shoulder.y + width * ratio * 0.25
      )
        return "home";
      return "between";
    };
    const left = arm(0),
      right = arm(1);
    if (left === "lost" || right === "lost") return lost;
    const phase = left === right ? left : "between";
    return {
      points,
      phase,
      detail:
        phase === "away"
          ? "Both arms overhead"
          : phase === "home"
            ? "Shoulder height"
            : "Move both arms together",
    };
  }
  if (move === "lift") {
    const points = [11, 12, 23, 24, 25, 26];
    if (!points.every(visible)) return lost;
    // Normalize each knee's vertical distance to torso height, independent of zoom.
    const torso = (at(23).y + at(24).y - at(11).y - at(12).y) / 2;
    if (torso < 0.1) return lost;
    const left = (at(25).y - at(23).y) / torso,
      right = (at(26).y - at(24).y) / torso;
    const lowered = Math.min(left, right) > 0.5;
    const raised = Math.min(left, right) < 0.2 && Math.max(left, right) > 0.5;
    return {
      points,
      phase: lowered ? "home" : raised ? "away" : "between",
      detail: lowered ? "Both knees down" : raised ? "Knee raised" : "Moving",
    };
  }
  const points = sideJoints[move].map((i) => i + side);
  if (!points.every(visible)) return lost;
  const first = at((move === "squat" ? 23 : 11) + side);
  const pivot = at((move === "squat" ? 25 : 13) + side);
  const last = at((move === "squat" ? 27 : 15) + side);
  const angle = jointAngle(first, pivot, last, ratio);
  if (angle === null) return lost;
  if (move === "push" || move === "wall") {
    const hip = at(23 + side);
    const dx = Math.abs(hip.x - first.x) * ratio,
      dy = hip.y - first.y;
    const torso = Math.hypot(dx, dy);
    if (torso < 0.1) return lost;
    const positioned =
      move === "push"
        ? dx > Math.abs(dy) && last.y - first.y > torso * 0.15
        : dy > dx && Math.abs(last.x - first.x) * ratio > torso * 0.15;
    if (!positioned) return lost;
  }
  const bent = move === "curl" ? 75 : move === "squat" ? 115 : 110;
  return {
    points,
    phase: angle >= 155 ? "home" : angle <= bent ? "away" : "between",
    detail: `${move === "squat" ? "Knee" : "Elbow"} ${angle}°`,
  };
}
// A complete cycle requires two stable endpoints and a return, on the same side.
export function counter(move: Move) {
  let side = 0,
    locked = false,
    reps = 0,
    start = false,
    turned = false,
    last = 0,
    lastSeen = -Infinity,
    since = 0,
    phase: Phase = "lost",
    gaps = 0;
  return (pose: Point[], ratio: number, now: number) => {
    if (now - last > 650 || (move === "squat" && phase === "lost" && now - lastSeen > 320)) {
      start = turned = locked = false;
      phase = "lost";
    }
    last = now;
    const ids = sideJoints[move];
    if (!locked && ids) {
      const score = (s: number) =>
        Math.min(...ids.map((i) => pose[i + s]?.visibility ?? (pose[i + s] ? 1 : 0)));
      side = score(1) > score(0) ? 1 : 0;
      if (observe(move, pose, ratio, side).phase === "lost") side = 1 - side;
    }
    const obs = observe(move, pose, ratio, side);
    if (obs.phase === "lost") {
      if (locked && phase !== "lost") gaps++;
      // Keep the same leg through brief occlusions. Never infer movement from missing frames.
      if (move !== "squat" || now - lastSeen > 320) locked = start = turned = false;
    } else {
      locked = true;
      lastSeen = now;
    }
    if (obs.phase !== phase) {
      phase = obs.phase;
      since = now;
    }
    if (now - since >= 90) {
      if (phase === "home") {
        if (start && turned) reps++;
        start = true;
        turned = false;
      }
      if (phase === "away" && start) turned = true;
    }
    const cue = phase === "lost" ? "frame" : !start ? "ready" : turned ? "return" : "track";
    let detail = obs.detail;
    if (move === "squat") {
      if (phase === "lost")
        detail = "Can’t see one full leg. Show hip, knee and ankle from the side.";
      else if (!start) detail += " · Stand upright to begin";
      else if (turned) detail += " · Stand back up";
      else detail += " · Ready for a squat";
    }
    if (phase === "lost" && (move === "wall" || move === "push"))
      detail = "Show your shoulder, elbow, wrist and hip from the side.";
    if (phase === "lost" && move === "press")
      detail = "Face the camera with both arms and hands in view.";
    if (phase === "lost" && move === "lift")
      detail = "Face the camera with shoulders, hips and knees visible.";
    return { ...obs, detail, reps, gaps, cue };
  };
}

export function cameraMove(name: string): Move | undefined {
  switch (name) {
    case "Bodyweight squat":
    case "Goblet squat":
      return "squat";
    case "Hammer curl":
    case "Bicep curl":
      return "curl";
    case "Push-up":
    case "Kneeling push-up":
      return "push";
    case "Wall push-up":
      return "wall";
    case "Standing dumbbell press":
    case "Seated shoulder press":
      return "press";
    case "Standing knee lift":
      return "lift";
    case "Jumping jack":
      return "jack";
    default:
      return undefined;
  }
}

export function cameraCue(reps: number, target: number | undefined, fallback: string) {
  if (!target) return fallback;
  if (reps >= target) return "targetMet";
  if (fallback !== "rep") return fallback;
  if (target >= 4 && reps === target - 2) return "twoMore";
  if (target >= 6 && reps === Math.ceil(target / 2)) return "halfway";
  return fallback;
}
