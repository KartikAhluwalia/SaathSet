export const setCount = 3;
export const exercises = {
  bench: "Dumbbell bench press",
  floor: "Dumbbell floor press",
} as const;

type Press = keyof typeof exercises;

export type Session = {
  readonly active: Press;
  readonly completed: readonly Press[];
};

export const initialSession: Session = { active: "bench", completed: [] };

export function updateSession(session: Session, action: "log" | "swap" | "undo"): Session {
  const { active, completed } = session;
  if (action === "undo") {
    return completed.length ? { active, completed: completed.slice(0, -1) } : session;
  }
  if (completed.length >= setCount) return session;

  if (action === "swap") {
    return { active: active === "bench" ? "floor" : "bench", completed };
  }
  // Record the actual press so a later equipment change can't rewrite history.
  return { active, completed: [...completed, active] };
}
