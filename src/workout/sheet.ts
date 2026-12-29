import { choices, gear, library, type Options, type Routine, validRoutine } from "./routine";

export type Row = { source: string; name: string; sets: string; reps: string };
function clean(value: unknown) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim().slice(0, 80)
    : "";
}
function key(text: string) {
  const normalized = text
    .toLowerCase()
    .replace(/[ -]/g, "")
    .replace(/presses$/, "press")
    .replace(/([^s])s$/, "$1");
  return normalized.replace(/^(dumbbell)?biceps?curl$/, "bicepcurl");
}
export function readRows(input: unknown): Row[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 6).map((item) => {
    const source = clean(item?.name);
    const match = library.find((m) => key(m.name) === key(source));
    return {
      source,
      name: match?.name ?? "",
      sets: clean(item?.sets),
      reps: clean(item?.reps),
    };
  });
}
export function fromSheet(rows: Row[], options: Options): Routine | null {
  const names = rows.map((x) => x.name);
  if (!rows.length || new Set(names).size !== names.length) return null;
  if (rows.some((x) => !/^[1-4]$/.test(x.sets) || !/^[1-9]\d{0,2}$/.test(x.reps))) return null;
  const equipment = gear.find((g) =>
    names.every((name) => choices({ ...options, equipment: g }).some((m) => m.name === name)),
  );
  if (!equipment) return null;
  const targets = rows.map((row) => ({ sets: Number(row.sets), reps: Number(row.reps) }));
  const r: Routine = {
    names,
    options: {
      ...options,
      focus: "Full body",
      equipment,
      place: equipment === "Gym machines" ? "Gym" : options.place,
    },
    sets: 1,
    targets,
    entries: [],
    until: 0,
  };
  return validRoutine(r) ? r : null;
}
