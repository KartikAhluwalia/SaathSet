import { schedule } from "../../../../workout/schedule";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const slots = schedule({
    monday: q.get("monday"),
    available: q.get("available")?.split(","),
    sessions: Number(q.get("sessions")),
    time: q.get("time"),
    minutes: Number(q.get("minutes")),
  });
  if (!slots) return new Response("Invalid weekly schedule", { status: 400 });
  // Floating local times keep 07:00 at 07:00 on the device importing the file.
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "");
  const local = (s: string) => `${s.replace(/[-:]/g, "")}00`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SaathSet//Week Planner//EN",
    ...slots.flatMap((s) => [
      "BEGIN:VEVENT",
      `UID:training-${local(s.start)}@saathset.vercel.app`,
      `DTSTAMP:${stamp}Z`,
      `DTSTART:${local(s.start)}`,
      `DTEND:${local(s.end)}`,
      "SUMMARY:SaathSet workout",
      "URL:https://saathset.vercel.app/#train",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ];
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="SaathSet-week.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
