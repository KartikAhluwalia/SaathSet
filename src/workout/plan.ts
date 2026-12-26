import { type Session, setCount } from "./session";

export type Constraints = {
  minutes: number | null;
  energy: "low" | "usual" | "unknown";
  equipment: "floor" | "bench" | "keep";
};

export function parseConstraints(input: unknown): Constraints | null {
  if (!input || typeof input !== "object") return null;
  const { minutes, energy, equipment } = input as Partial<Constraints>;
  if (
    minutes !== null &&
    (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 240)
  )
    return null;
  if (energy !== "low" && energy !== "usual" && energy !== "unknown") return null;
  if (equipment !== "floor" && equipment !== "bench" && equipment !== "keep") return null;
  if (energy === "unknown" && minutes === null && equipment === "keep") return null;
  return { minutes, energy, equipment };
}

// A shorter session is an offer, never an instruction to rush through sets.
export function suggest(session: Session, input: Constraints) {
  const left = (session.target ?? setCount) - session.completed.length;
  const timeCap =
    input.minutes === null || input.minutes > 15 ? setCount : input.minutes <= 5 ? 1 : 2;
  const energyCap = input.energy === "low" ? 1 : setCount;
  const remaining = Math.min(left, timeCap, energyCap);
  const active = input.equipment === "keep" ? session.active : input.equipment;
  return { active, remaining, target: session.completed.length + remaining };
}
