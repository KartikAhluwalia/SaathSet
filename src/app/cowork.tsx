import { useState } from "react";
import type { report } from "../workout/report";
import { weekdays } from "../workout/schedule";
import { dateKey } from "../workout/week";

export default function Cowork({ week }: { week: ReturnType<typeof report> }) {
  const [days, setDays] = useState<string[]>(["Mon", "Wed", "Fri"]);
  const [count, setCount] = useState(3);
  const [time, setTime] = useState("07:00");
  const [minutes, setMinutes] = useState(30);
  const [message, status] = useState("");
  const monday = new Date(`${week.start}T12:00:00`);
  monday.setDate(monday.getDate() + 7);
  const valid = days.length >= count && time.length === 5;
  const prompt = `Week of ${week.start} · Sets logged ${week.sets} · Days completed ${week.finishedDays}. Use the SaathSet connector tool plan_saathset_week with these exact arguments:
${JSON.stringify({ monday: dateKey(monday), available: days, sessions: count, time, minutes })}
Show the proposed local dates and times and the exact clickable .ics download link from the tool. Do not book anything. If the tool is unavailable, tell me instead of making up a link.`;
  return (
    <details className="cowork-week" onChangeCapture={() => status("")}>
      <summary>Plan the following week with Cowork</summary>
      <p>Week of {dateKey(monday)} · local time</p>
      <fieldset>
        <legend>Available days</legend>
        {weekdays.map((day) => (
          <label key={day}>
            <input
              type="checkbox"
              checked={days.includes(day)}
              onChange={() =>
                setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])
              }
            />
            {day}
          </label>
        ))}
      </fieldset>
      <div>
        <label>
          Sessions
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {weekdays.map((day, i) => (
              <option key={day}>{i + 1}</option>
            ))}
          </select>
        </label>
        <label>
          Start
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label>
          Minutes
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[15, 20, 30, 45, 60, 90].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>
      {valid ? (
        <>
          <p>
            Review before sharing. Copy this into Indus Cowork with the SaathSet connector
            enabled.
          </p>
          <textarea
            aria-label="Cowork prompt"
            readOnly
            value={prompt}
            rows={6}
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt);
                status("Copied. Paste in Cowork.");
              } catch {
                status("Select the text above and copy it manually.");
              }
            }}
          >
            Copy prompt
          </button>
          <a href="https://indus.sarvam.ai/indus" target="_blank" rel="noreferrer">
            Open Cowork ↗
          </a>
          <p role="status">{message}</p>
        </>
      ) : (
        <p role="alert">Choose at least {count} available days and a start time.</p>
      )}
      <details>
        <summary>Set up the connector</summary>
        <p>
          In Cowork add a custom MCP connector called SaathSet with no authentication. Test it
          and enable it in your chat.
        </p>
        <code>https://saathset.vercel.app/api/cowork</code>
      </details>
    </details>
  );
}
