export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const scheduleSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    monday: { type: "string", description: "Monday starting the requested week, YYYY-MM-DD" },
    available: {
      type: "array",
      items: { type: "string", enum: weekdays },
      minItems: 1,
      maxItems: 7,
      uniqueItems: true,
    },
    sessions: { type: "integer", minimum: 1, maximum: 7 },
    time: { type: "string", description: "Local start time in 24-hour HH:MM format" },
    minutes: { type: "integer", minimum: 5, maximum: 180 },
  },
  required: ["monday", "available", "sessions", "time", "minutes"],
};
export function schedule(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { monday, available, sessions, time, minutes } = input as Record<string, unknown>;
  if (
    Object.keys(input).length !== 5 ||
    typeof monday !== "string" ||
    !/^20\d\d-\d\d-\d\d$/.test(monday) ||
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    !Array.isArray(available) ||
    available.length > 7 ||
    typeof sessions !== "number" ||
    !Number.isInteger(sessions) ||
    sessions < 1 ||
    sessions > available.length ||
    typeof minutes !== "number" ||
    !Number.isInteger(minutes) ||
    minutes < 5 ||
    minutes > 180
  )
    return null;
  const start = new Date(`${monday}T${time}:00Z`);
  if (start.getUTCDay() !== 1 || start.toISOString().slice(0, 10) !== monday) return null;
  const allowed = weekdays.map((_, i) => i).filter((i) => available.includes(weekdays[i]));
  if (allowed.length !== available.length) return null;
  // At most 127 subsets. Spread visits across the week, including the Sunday/Monday gap.
  let best: number[] = [],
    cost = Infinity;
  for (let mask = 1; mask < 1 << allowed.length; mask++) {
    const days = allowed.filter((_, i) => mask & (1 << i));
    if (days.length !== sessions) continue;
    const score = days.reduce(
      (n, d, i) => n + ((days[i + 1] ?? (days[0] ?? 0) + 7) - d) ** 2,
      0,
    );
    if (score < cost) {
      best = days;
      cost = score;
    }
  }
  return best.map((i) => {
    const at = start.getTime() + i * 86400000;
    return {
      day: weekdays[i],
      start: new Date(at).toISOString().slice(0, 16),
      end: new Date(at + minutes * 60000).toISOString().slice(0, 16),
    };
  });
}
export function calendarUrl(origin: string, input: Record<string, unknown>) {
  const url = new URL("/api/cowork/calendar", origin);
  for (const name of scheduleSchema.required) url.searchParams.set(name, String(input[name]));
  return url.href;
}
