export const moves = {
  squat: [
    "Squats",
    "Stand sideways. Step back until your hip, knee and ankle are visible. Start standing, squat, then stand again.",
  ],
  curl: ["Bicep curls", "Side view · keep your shoulder, elbow and wrist in frame."],
  jack: ["Jumping jacks", "Front view · leave room for both hands and feet."],
} as const;
export type Move = keyof typeof moves;
export type Point = { x: number; y: number; visibility?: number };
export type Phase = "home" | "away" | "between" | "lost";
export type Observation = { phase: Phase; points: number[]; detail: string };
const lost: Observation = { phase: "lost", points: [], detail: "Move into view" };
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
  const ids = move === "curl" ? [11, 13, 15] : [23, 25, 27];
  const points = ids.map((i) => i + side);
  if (!points.every(visible)) return lost;
  const pivot = at((ids[1] as number) + side);
  const vector = (i: number) => ({ x: (at(i).x - pivot.x) * ratio, y: at(i).y - pivot.y });
  const a = vector(points[0] as number),
    b = vector(points[2] as number);
  if (Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)) < 0.045) return lost;
  const angle = Math.round(
    (Math.atan2(Math.abs(a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y) * 180) / Math.PI,
  );
  return {
    points,
    phase: angle >= 155 ? "home" : angle <= (move === "curl" ? 75 : 115) ? "away" : "between",
    detail: `${(move === "curl" ? "Elbow " : "Knee ") + angle}°`,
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
    if (!locked && move !== "jack") {
      const ids = move === "curl" ? [11, 13, 15] : [23, 25, 27];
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
