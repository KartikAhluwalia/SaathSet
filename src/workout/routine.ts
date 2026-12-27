import type { Profile } from "./profile";

export const groups = ["Push", "Pull", "Legs", "Core"] as const;
export const focuses = ["Full body", "Upper body", "Lower body", ...groups] as const;
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
export const gear = ["Bodyweight", "Dumbbells", "Bench + dumbbells", "Gym machines"] as const;
export const places = ["Home", "Gym"] as const;
export type Focus = (typeof focuses)[number];
type Equipment = (typeof gear)[number];
type Group = (typeof groups)[number];
type Move = { name: string; group: Group; equipment: Equipment };
function moves(group: Group, equipment: Equipment, ...names: string[]): Move[] {
  return names.map((name) => ({ name, group, equipment }));
}
export const library = [
  ...moves("Push", "Bodyweight", "Wall push-up", "Kneeling push-up", "Push-up"),
  ...moves("Push", "Dumbbells", "Dumbbell floor press", "Standing dumbbell press"),
  ...moves("Push", "Bench + dumbbells", "Dumbbell bench press", "Seated shoulder press"),
  ...moves("Push", "Gym machines", "Chest press machine", "Cable triceps pressdown"),
  ...moves("Pull", "Bodyweight", "Prone Y raise", "Reverse snow angel", "Prone W raise"),
  ...moves("Pull", "Dumbbells", "Dumbbell row", "Hammer curl", "Dumbbell reverse fly"),
  ...moves("Pull", "Bench + dumbbells", "Bench-supported row"),
  ...moves("Pull", "Gym machines", "Lat pulldown", "Seated cable row"),
  ...moves(
    "Legs",
    "Bodyweight",
    "Bodyweight squat",
    "Glute bridge",
    "Standing calf raise",
    "Reverse lunge",
  ),
  ...moves(
    "Legs",
    "Dumbbells",
    "Goblet squat",
    "Dumbbell Romanian deadlift",
    "Dumbbell calf raise",
  ),
  ...moves("Legs", "Gym machines", "Leg press", "Seated leg curl"),
  ...moves(
    "Core",
    "Bodyweight",
    "Dead bug",
    "Bird dog",
    "Heel tap",
    "Bent-knee fallout",
    "Standing knee lift",
  ),
  ...moves("Core", "Dumbbells", "Suitcase march", "Weighted crunch"),
  ...moves("Core", "Gym machines", "Cable Pallof press", "Abdominal crunch machine"),
  ...moves("Legs", "Bodyweight", "Jumping jack"),
  ...moves("Pull", "Dumbbells", "Bicep curl"),
];
export type Options = {
  focus: Focus;
  level: (typeof levels)[number];
  equipment: Equipment;
  place: (typeof places)[number];
  minutes: number;
  easy: boolean;
};
export type Entry = { name: string; reps: number; kg: number };
export type Routine = {
  options: Options;
  names: string[];
  sets: number;
  targets?: { sets: number; reps: number }[];
  entries: Entry[];
  until: number;
};
export function split(days: number): Focus[] {
  if (days <= 3) return Array<Focus>(days).fill("Full body");
  return (
    ["Upper body", "Lower body", "Push", "Pull", "Legs", "Core", "Full body"] as Focus[]
  ).slice(0, days);
}
export function defaults(profile: Profile | null, count: number): Options {
  const days = profile?.days ?? 3;
  return {
    focus: split(days)[count % days] ?? "Full body",
    level: "Beginner",
    equipment: "Bodyweight",
    place: "Home",
    minutes: profile?.minutes ?? 20,
    easy: false,
  };
}
export function choices(o: Options) {
  return library
    .filter(
      (m) =>
        m.equipment === "Bodyweight" ||
        m.equipment === o.equipment ||
        (o.equipment === "Bench + dumbbells" && m.equipment === "Dumbbells"),
    )
    .sort((a, b) => Number(b.equipment === o.equipment) - Number(a.equipment === o.equipment));
}
export function build(o: Options, goal?: Profile["goal"]): Routine {
  const order: Group[] =
    o.focus === "Full body"
      ? [...groups]
      : o.focus === "Upper body"
        ? ["Push", "Pull"]
        : o.focus === "Lower body"
          ? ["Legs"]
          : [o.focus];
  const sets =
    o.easy || o.minutes < 15
      ? 1
      : Math.min(o.minutes < 30 ? 2 : 4, levels.indexOf(o.level) + 2);
  const n = Math.min(o.easy ? 3 : 6, Math.max(1, Math.floor(o.minutes / (sets * 2))));
  const names: string[] = [];
  const pool = choices(o);
  const preference =
    goal === "Build strength"
      ? ["Push", "Legs", "Pull", "Core"]
      : goal === "Build endurance"
        ? ["Legs", "Core", "Push", "Pull"]
        : null;
  if (preference && o.focus === "Full body")
    order.sort((a, b) => preference.indexOf(a) - preference.indexOf(b));
  for (let i = 0; i < n; i++) {
    const move = pool.find(
      (m) => m.group === order[i % order.length] && !names.includes(m.name),
    );
    if (
      move &&
      pool.filter((m) => m.group === move.group && !names.includes(m.name)).length > 1
    )
      names.push(move.name);
  }
  return { options: o, names, sets, entries: [], until: 0 };
}
export function setsAt(r: Routine, i: number) {
  return r.targets?.[i]?.sets ?? r.sets;
}
export function setOffset(r: Routine, index = r.names.length) {
  return r.names.slice(0, index).reduce((sum, _, i) => sum + setsAt(r, i), 0);
}
export function currentMove(r: Routine) {
  const i = r.names.findIndex((_, i) => r.entries.length < setOffset(r, i + 1));
  return i === -1 ? r.names.length : i;
}
export function alternatives(r: Routine) {
  const index = currentMove(r);
  const group = library.find((m) => m.name === r.names[index])?.group;
  return choices(r.options).filter((m) => m.group === group && !r.names.includes(m.name));
}
export function record(r: Routine, reps: number, kg: number, now: number) {
  const name = r.names[currentMove(r)];
  if (
    !name ||
    !Number.isInteger(reps) ||
    reps < 1 ||
    reps > 999 ||
    !Number.isFinite(kg) ||
    kg < 0 ||
    kg > 1000
  )
    return r;
  const entries = [...r.entries, { name, reps, kg }];
  return { ...r, entries, until: entries.length === setOffset(r) ? 0 : now + 60000 };
}
export function validRoutine(value: unknown): value is Routine {
  const r = value as Routine;
  const o = r?.options;
  if (
    !o ||
    !places.includes(o.place) ||
    !levels.includes(o.level) ||
    !gear.includes(o.equipment) ||
    !focuses.includes(o.focus) ||
    !Number.isInteger(o.minutes) ||
    o.minutes < 1 ||
    o.minutes > 240 ||
    typeof o.easy !== "boolean"
  )
    return false;
  const pool = choices(o);
  return (
    Number.isInteger(r.sets) &&
    r.sets >= 1 &&
    r.sets <= 4 &&
    Number.isFinite(r.until) &&
    Array.isArray(r.names) &&
    r.names.length >= 1 &&
    r.names.length <= 6 &&
    (r.targets === undefined ||
      (Array.isArray(r.targets) &&
        r.targets.length === r.names.length &&
        r.targets.every(
          (t) =>
            t &&
            Number.isInteger(t.sets) &&
            t.sets >= 1 &&
            t.sets <= 4 &&
            Number.isInteger(t.reps) &&
            t.reps >= 1 &&
            t.reps <= 999,
        ))) &&
    r.names.every((n) => pool.some((m) => m.name === n)) &&
    Array.isArray(r.entries) &&
    r.entries.length <= setOffset(r) &&
    r.entries.every(
      (e) =>
        e &&
        pool.some((m) => m.name === e.name) &&
        Number.isInteger(e.reps) &&
        e.reps > 0 &&
        e.reps <= 999 &&
        Number.isFinite(e.kg) &&
        e.kg >= 0 &&
        e.kg <= 1000,
    )
  );
}
export function fields(raw: unknown) {
  const data = raw as Partial<Options>;
  if (!data || typeof data !== "object") return null;
  const result: Partial<Options> = {};
  if (data.focus && focuses.includes(data.focus)) result.focus = data.focus;
  if (data.level && levels.includes(data.level)) result.level = data.level;
  if (data.equipment && gear.includes(data.equipment)) result.equipment = data.equipment;
  if (data.place && places.includes(data.place)) result.place = data.place;
  if (
    data.minutes &&
    Number.isInteger(data.minutes) &&
    data.minutes >= 1 &&
    data.minutes <= 240
  )
    result.minutes = data.minutes;
  if (typeof data.easy === "boolean") result.easy = data.easy;
  return Object.keys(result).length ? result : null;
}
