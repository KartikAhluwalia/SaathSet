"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { type Session, setCount } from "../workout/session";
import { useCloud } from "./cloud";
import { guestKeys, storeLocal } from "./device";

// Positions are fractions of the set log, not a clock or the user's location.
const light = [
  ["#283452", "#ae7180", "#ffba83"],
  ["#6c5777", "#ed8c70", "#ffe4a0"],
  ["#c37270", "#ffb46b", "#ffebae"],
  ["#f6a14d", "#ffcf74", "#fff0b1"],
] as const;

function Bengaluru() {
  return (
    <g transform="translate(471 164)">
      <path d="M-134 19v-35H-71v-10H71v10H134V30H-134Z" />
      {[-111, -62, 62, 111].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-11 -13v-12h-3v-3h4q-1-10 10-14 11 4 10 14h4v3h-3v12Z" />
          <path d="M0-41v-8" stroke="currentColor" strokeWidth="2" />
          <path d="M-6-23v7m6-7v7m6-7v7" stroke="#f4b26f" strokeWidth="2" />
        </g>
      ))}
      <path d="M-41-22v-13h-6v-4h14v-10h8v-9h-3v-4h5q0-17 23-26 23 9 23 26h5v4h-3v9h8v10h14v4h-6v13ZM-2-87v-11h4v11Z" />
      <path
        d="M-21-63q3-16 21-23-12 10-13 23M-25-59h50v2h-50M-40-33h80v2h-80M-134-11h268v2h-268"
        fill="#f5b472"
      />
      {[-18, -9, 0, 9, 18].map((x) => (
        <path key={x} d={`M${x} -54v6`} stroke="#f4b26f" strokeWidth="4" />
      ))}
      <path d="M-45-30h90v4h-90zM-49-22h98v3h-98z" fill="#985246" />
      <path d="M-126-2H126" stroke="#efa968" strokeDasharray="5 6" strokeWidth="8" />
      <path d="M-48-21h96V10h-96z" />
      <path d="M-40-5H42" stroke="#faaf6a" strokeDasharray="5 7" strokeWidth="19" />
      <path d="M-50-18h100M-120 6h240" stroke="#e48a54" strokeWidth="2" />
    </g>
  );
}

function Delhi() {
  return (
    <g transform="translate(475 181)">
      <path
        fillRule="evenodd"
        d="M-55 0v-14h4v-61h-5v-6h6v-18h5v-7h12v-6h13q1-9 20-9t20 9h13v6h12v7h5v18h6v6h-5v61h4V0ZM-21 0h42v-37a21 21 0 0 0-42 0Z"
      />
      <path d="M-48-97h96v14h-96zM-48-73h18v52h-18zM30-73h18v52h-18z" fill="#ba6345" />
      <path
        d="M-44-96h5v12h-5zm0 25h5v48h-5zm76 0h5v48h-5zM-50-79h100v2h-100z"
        fill="#ffbe7e"
      />
      <path d="M-26-23v-15a26 26 0 0 1 52 0v15" fill="none" stroke="#d68753" strokeWidth="2" />
      <path d="M-125 0v-32h-4l14-10 14 10h-4V0zm222 0v-32h-4l14-10 14 10h-4V0z" />
    </g>
  );
}

const windows = Array.from({ length: 11 }, (_, i) => i * 17 + 9);

function Metro({ progress }: { progress: number }) {
  return (
    <g className="train" style={{ transform: `translate(${17 + 392 * progress}px,174px)` }}>
      <path d="M0 23V7Q0 2 6 2H189Q201 2 207 11L213 23Z" className="carriage" fill="#fff1c3" />
      <path d="M5 1H182" stroke="currentColor" strokeWidth="3" strokeDasharray="35 11" />
      {windows.map((x) => (
        <rect key={x} x={x} y="6" width="12" height="8" rx="1" fill="currentColor" />
      ))}
      <path d="M190 6h11l7 9h-13Z" fill="currentColor" />
      <path d="M0 17h206l4 4H0Z" fill="#c23d22" />
      <path className="night" d="M202 17h7l2 3h-9z" fill="#fff4ba" />
      <path d="M54 1v22M122 1v22" stroke="currentColor" strokeWidth="4" />
    </g>
  );
}

export function Skyline({ progress, delhi }: { progress: number; delhi: boolean }) {
  const [top, middle, horizon] = light[Math.round(progress * (light.length - 1))] ?? light[0];
  return (
    <svg
      className="skyline"
      viewBox="0 0 640 244"
      aria-hidden="true"
      style={{ color: progress > 0.6 ? "#603333" : "#37283b" }}
    >
      <defs>
        <linearGradient id="dawn" x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".5" stopColor={middle} />
          <stop offset=".82" stopColor={horizon} />
        </linearGradient>
        <linearGradient id="midnight" x2="0" y2="1">
          <stop stopColor="#101831" />
          <stop offset=".45" stopColor="#304572" />
          <stop offset=".78" stopColor="#a15f60" />
          <stop offset="1" stopColor="#352843" />
        </linearGradient>
        <radialGradient id="moonlight">
          <stop stopColor="#fff5ca" stopOpacity=".32" />
          <stop offset="1" stopColor="#96bfff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="floodlight" x2="0" y2="1">
          <stop stopColor="#161629" />
          <stop offset=".55" stopColor="#27213a" />
          <stop offset="1" stopColor="#9c5039" />
        </linearGradient>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".7" fill="#37283b" />
        </pattern>
        <path id="bird" d="M-10-3q8-1 10 5 4-7 12-7-7 2-12 12-4-8-10-10" />
        <path
          id="tree"
          d="M-4 0L-6-49Q-18-70-34-70L-10-56-8-80H-2l2 21 20-13L6-56 3 0ZM-5-69C-56-52-71-82-51-90q-1-14 18-15 9-22 30-11 30-8 34 12 20-4 20 11 21 3 4 18Q29-69-5-69"
        />
      </defs>
      <rect className="day" width="640" height="244" fill="url(#dawn)" />
      <g className="night">
        <rect width="640" height="244" fill="url(#midnight)" />
        <path
          stroke="#e7eeff"
          opacity=".68"
          strokeLinecap="round"
          strokeWidth="1.6"
          d="M31 45h.1M64 18h.1M112 51h.1M169 15h.1M179 69h.1M211 54h.1M246 82h.1M302 19h.1M361 88h.1M396 24h.1M420 57h.1M461 14h.1M514 38h.1M538 83h.1M567 54h.1M612 16h.1"
        />
        <path
          fill="#fff0cc"
          d="M382 47l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM121 19l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"
        />
        <g transform={`translate(278 ${98 - 48 * progress})`}>
          <circle r="112" fill="url(#moonlight)" />
          <circle r="36" fill="#d6e4ff" opacity=".07" />
          <circle r="28" fill="#fff1ca" />
          <path d="M-7-27a28 28 0 0 0 30 43A28 28 0 0 1-7-27" fill="#ddd2b2" />
        </g>
      </g>
      <g className="stars" opacity={Math.max(0, 1 - 2 * progress)} fill="#fff8e3">
        <path d="M90 31h3v3h-3zm58 32h2v2h-2zm99-41h2v2h-2zm72 26h3v3h-3zm45-11h2v2h-2zm79 9h2v2h-2zm143-23h3v3h-3z" />
        <path d="M194 26l1 6 6 1-6 1-1 6-1-6-6-1 6-1Z" />
      </g>
      <g
        className="sun day"
        style={{ transform: `translate(278px,${163 - 97 * progress}px)` }}
        fill="#fff6c8"
      >
        <circle r="51" />
        <circle r="62" opacity=".13" />
        <circle r="71" opacity=".09" />
      </g>
      <path
        className="clouds"
        fill="#ffedc2"
        opacity=".58"
        d="M0 83h65l14-8h50l15 5h66l-51 3-85 3H0zm175 27h67l45 4H140zm201-47h42l13-5h68l10-4h55l19 4h57v7H356zM95 46h62l31 3H85zM303 97h78l42 5H290z"
      />
      <g className="buildings" fill="currentColor">
        <use href="#bird" transform="translate(335 83) rotate(-9)" />
        <use href="#bird" transform="translate(359 62) scale(.72)" />
        <use href="#bird" transform="translate(379 73) scale(.48)" />
        <path
          opacity=".21"
          d="M0 137l74 3 46-10 32 12 55-5 37 12 55-3 28-8 33-1 53-15 78 9 101-23 48 15v80H0Z"
        />
        <path
          opacity=".43"
          d="M0 157h73v-36h22v21h10v-28h21v34h14v-44h10V95h9v9h11v52h15v-19h10v-8h9v4h7v30h43v-7h18v10h17v-22h19v16h9v-12h6v-17h17v28h27v-14h50v22h114v-40h22v32h38v-55h43v110H0Z"
        />
        <path
          d="M0 186V87h65v46h19v18h19v-21h24v20h39v19h14v-16h18v9h19v14h24v-6h16v9h61v-8h24v-17h22v32Z"
          opacity=".78"
        />
        <path
          d="M108 139h16m-16 7h16m22-31h17m-17 7h17m-17 7h17m163 13h14"
          stroke="#ffcd7f"
          strokeWidth="3"
          strokeDasharray="3 4"
        />
        <path
          className="night"
          stroke="#ffda98"
          strokeWidth="2.5"
          strokeDasharray="3 5 3 10"
          d="M79 129h13m-13 7h12m56 3h17m22 6h21m-21 7h19m86-1h14m21-15h12m191-3h19m43-21h31m-31 7h30"
        />
        <g className="monument">{delhi ? <Delhi /> : <Bengaluru />}</g>
        <path d="M0 192l127-28 85 13 33 4 55-6 57 3 47-7 50 6 41-3 145-11v81H0Z" />
      </g>
      <path d="M0 181H640V244H0Z" fill="url(#dots)" opacity=".4" />
      <Metro progress={progress} />
      <g className="foreground" fill="#1d1e27">
        <path d="M0 197h640v10H0zM0 211h640v5H0zM0 238l53-14 77 12 54-10 50 7 50-3 75 5 89-12 40 8 80-14 72 1v30H0Z" />
        <path d="M0 220H640" stroke="#1d1e27" strokeWidth="45" strokeDasharray="12 87" />
        <use href="#tree" transform="translate(30 207) scale(1.43)" />
        <use href="#tree" transform="translate(11 180) scale(.92)" />
        <use href="#tree" transform="translate(624 201) scale(.91)" />
        <use href="#tree" transform="translate(584 200) scale(.45)" />
        <path d="M0 203q19-27 44-10 20-15 39 14l15 20 72 17H0Zm471 41 46-13q8-19 27-12 8-26 31-17 27-35 48-19l17-8v69Z" />
      </g>
      <rect width="640" height="244" fill="url(#dots)" opacity=".16" />
    </svg>
  );
}

export default function Sunrise({
  session,
  daylight,
}: {
  session: Session;
  daylight?: number;
}) {
  const count = session.completed.length;
  const cloud = useCloud();
  const [city, setCity] = useState("Bengaluru");
  useEffect(() => {
    try {
      const v = cloud ? cloud.city : localStorage.getItem(guestKeys.city);
      if (v === "Delhi" || v === "Text only") setCity(v);
    } catch {
      /* Optional preference */
    }
  }, [cloud]);
  return (
    <div className="sunrise">
      <label className="scene-picker">
        <MapPin size={15} aria-hidden="true" />
        <select
          aria-label="Workout backdrop"
          value={city}
          onChange={(event) => {
            setCity(event.target.value);
            try {
              if (cloud) cloud.saveCity(event.target.value);
              else storeLocal(guestKeys.city, event.target.value);
            } catch {
              /* Optional preference */
            }
          }}
        >
          <option>Bengaluru</option>
          <option>Delhi</option>
          <option>Text only</option>
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      {city !== "Text only" && (
        <Skyline
          progress={daylight ?? count / (session.target ?? setCount)}
          delhi={city === "Delhi"}
        />
      )}
    </div>
  );
}
