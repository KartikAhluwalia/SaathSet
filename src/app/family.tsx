import { useEffect, useState } from "react";
import { dateKey, finished, type Log, weekOf } from "../workout/week";
import Circle from "./circle";
import { Skyline } from "./sunrise";
import "./family.css";

function display(time: number) {
  return (
    new Date(time).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
}
function parse(hash: string) {
  const m = /^#family=(\d{13})-(5|10|15|20|30)-([0-7]|x)$/.exec(hash);
  if (!m) return null;
  return { start: Number(m[1]), minutes: Number(m[2]), days: m[3] };
}
function Countdown({ start, minutes }: { start: number; minutes: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const end = start + minutes * 60000;
  const waiting = now < start;
  const left = Math.ceil(Math.max(0, (waiting ? start : end) - now) / 1000);
  const time = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  return (
    <>
      <Skyline
        progress={Math.min(1, Math.max(0, (now - start) / (end - start)))}
        delhi={true}
      />
      <h2>{waiting ? "Starts in" : left ? "Time left" : "Walk window ended"}</h2>
      {left > 0 && <output aria-live="off">{time}</output>}
      <p>
        {display(start)} · {minutes} min
      </p>
      <p>
        Open the same link on both phones. The timer follows each phone’s clock. You can call
        each other separately.
      </p>
    </>
  );
}
export default function Family({ hash, clock, log }: { hash: string; clock: Date; log: Log }) {
  const invite = parse(hash);
  const [start, setStart] = useState(() => Math.ceil((Date.now() + 300000) / 60000) * 60000);
  const [minutes, setMinutes] = useState(10);
  const [share, setShare] = useState(false);
  const [message, say] = useState("");
  const week = weekOf(clock);
  const days = week.filter((d) => finished(log[dateKey(d)])).length;
  const href =
    location.origin +
    location.pathname +
    "#family=" +
    start +
    "-" +
    minutes +
    "-" +
    (share ? days : "x");
  const local = new Date(start - new Date(start).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  const expired = start <= clock.getTime();
  return (
    <section className="family">
      <div className="kicker">Family</div>
      <h1>Walk together</h1>
      {invite ? (
        <>
          <Countdown {...invite} />
          {invite.days !== "x" && (
            <p>
              Your walking partner shared {invite.days} workout days for the week they sent this
              invite.
            </p>
          )}
          <a href="#family">Plan another walk</a>
        </>
      ) : (
        <>
          {hash !== "#family" && (
            <p role="alert">This invite is incomplete. Ask for a fresh link.</p>
          )}
          <div className="family-grid">
            <div>
              <Skyline progress={days / 7} delhi={false} />
              <h2>Your week · {days} / 7 days</h2>
              <div className="familyweek">
                {week.map((d) => (
                  <span key={dateKey(d)} data-done={finished(log[dateKey(d)])}>
                    {d.toLocaleDateString("en-IN", { weekday: "short" })}
                    <br />
                    {finished(log[dateKey(d)]) ? "✓" : d.getDate()}
                  </span>
                ))}
              </div>
              <Circle />
            </div>
            <section className="walk">
              <h2>Plan a walk</h2>
              <p>
                Invite someone to walk at the same time, wherever they are. No account needed.
              </p>
              <div className="walkfields">
                <label>
                  Start on this device
                  <input
                    type="datetime-local"
                    value={local}
                    onChange={(e) => {
                      const value = Date.parse(e.target.value);
                      if (Number.isFinite(value)) {
                        setStart(value);
                        say("");
                      }
                    }}
                  />
                </label>
                <label>
                  Duration
                  <select
                    value={minutes}
                    onChange={(e) => {
                      setMinutes(Number(e.target.value));
                      say("");
                    }}
                  >
                    {[5, 10, 15, 20, 30].map((n) => (
                      <option key={n} value={n}>
                        {n} min
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p>{display(start)}</p>
              <label className="share-count">
                <input
                  type="checkbox"
                  checked={share}
                  onChange={(e) => {
                    setShare(e.target.checked);
                    say("");
                  }}
                />{" "}
                Include my weekly workout count ({days})
              </label>
              <p>
                Anyone with the link can see the time, duration and any count you include. The
                count is a snapshot.
              </p>
              {expired ? (
                <p role="alert">Choose a future start time.</p>
              ) : (
                <>
                  <button
                    type="button"
                    className="log"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(href);
                        say("Copied. Send the link, then open the timer here.");
                      } catch {
                        say(`Copy this link manually · ${href}`);
                      }
                    }}
                  >
                    Copy walk invite
                  </button>
                  <div role="status">{message}</div>
                  <a href={href}>Open walk timer</a>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
