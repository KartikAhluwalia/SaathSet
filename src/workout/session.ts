import type { Routine } from "./routine";
export const setCount = 3;
export const exercises = {
  bench: "Dumbbell bench press",
  floor: "Dumbbell floor press",
} as const;

type Press = keyof typeof exercises;

export type Session = {
  readonly routine?: Routine | null;
  readonly target?: number;
  readonly active: Press;
  readonly completed: readonly Press[];
};

export const initialSession: Session = { active: "bench", completed: [] };

export type Action = "log" | "swap" | "undo" | { active: Press; target: number };
export function updateSession(session: Session, action: Action): Session {
  const { active, completed } = session;
  if (action === "undo") {
    return completed.length ? { ...session, completed: completed.slice(0, -1) } : session;
  }
  const limit = session.target ?? setCount;
  if (completed.length >= limit) return session;
  if (typeof action === "object") {
    if (
      !Number.isInteger(action.target) ||
      action.target <= completed.length ||
      action.target > limit
    )
      return session;
    return { ...session, active: action.active, target: action.target };
  }

  if (action === "swap") {
    return { ...session, active: active === "bench" ? "floor" : "bench", completed };
  }
  // Record the actual press so a later equipment change can't rewrite history.
  return { ...session, completed: [...completed, active] };
}
