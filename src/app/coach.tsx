"use client";

import { ChevronDown, LoaderCircle, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import {
  type CoachLanguage,
  coachLanguages,
  cues,
  scripted,
  type Tone,
  tones,
  workoutCue,
} from "../workout/cues";
import { setCount } from "../workout/session";
import { useCloud } from "./cloud";
import Commands, { type CommandProps } from "./commands";
import { guestCoach, rememberCoach } from "./device";
import { Cue } from "./feedback";
import Profile from "./profile";
import { useVoice } from "./use-voice";

export default function Coach({ session, dispatch, checkIn }: CommandProps) {
  const cue = workoutCue(session);
  const count = session.completed.length;
  const cloud = useCloud();
  const [initial] = useState(() => (cloud ? null : guestCoach()));
  const [language, setLanguage] = useState<CoachLanguage>(initial?.language ?? "en-IN");
  const [tone, setTone] = useState<Tone>(initial?.tone ?? "buddy");
  const voice = useVoice(`/api/coach?cue=${cue}&lang=${language}&tone=${tone}`, count);
  const action = { idle: "Replay cue", loading: "Cancel cue", playing: "Stop cue" }[
    voice.phase
  ];
  const Icon = { idle: RotateCcw, loading: LoaderCircle, playing: Square }[voice.phase];

  return (
    <div className="coach">
      <p
        className="encouragement"
        lang={
          scripted(language) || voice.caption
            ? language === "od-IN"
              ? "or-IN"
              : language
            : "en-IN"
        }
        role="status"
      >
        {scripted(language)
          ? cues[tone][cue][language]
          : voice.caption || cues[tone][cue]["en-IN"]}
      </p>
      {!scripted(language) && (
        <small>
          {voice.caption
            ? "Translated by Mayura · This workout only"
            : voice.enabled
              ? "English shown until the translated cue is ready."
              : "Start coach for translated captions and audio."}
        </small>
      )}
      <div className="voice">
        <button
          type="button"
          onClick={voice.toggle}
          aria-label={voice.enabled ? "Mute coach" : "Start coach"}
        >
          {voice.enabled ? <VolumeX size={18} /> : <Volume2 size={18} />}
          {voice.enabled ? "Mute" : "Start coach"}
        </button>
        {voice.enabled && (
          <button
            className="cue-control"
            type="button"
            aria-label={action}
            title={action}
            onClick={voice.phase === "idle" ? voice.play : voice.stop}
          >
            <Icon
              size={17}
              fill={voice.phase === "playing" ? "currentColor" : "none"}
              className={voice.phase}
              aria-hidden="true"
            />
          </button>
        )}
        <label>
          <select
            aria-label="Coach style"
            value={tone}
            onChange={(event) => {
              const next = event.target.value as Tone;
              setTone(next);
              if (!cloud) rememberCoach(language, next);
            }}
          >
            {Object.entries(tones).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        <label>
          <select
            aria-label="Coach language"
            value={language}
            onChange={(event) => {
              const next = event.target.value as CoachLanguage;
              setLanguage(next);
              if (!cloud) rememberCoach(next, tone);
            }}
          >
            {Object.entries(coachLanguages).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        {voice.error && <span role="alert">{voice.error}</span>}
      </div>
      <Cue voice={voice} />
      <Commands
        checkIn={checkIn}
        key={cue + session.active + count + (session.target ?? setCount)}
        session={session}
        dispatch={dispatch}
        quiet={voice.stop}
      />
      <Profile
        quiet={voice.stop}
        language={language}
        tone={tone}
        apply={(p) => {
          if (!cloud && guestCoach()) return;
          setLanguage(p.language);
          setTone(p.tone);
        }}
      />
    </div>
  );
}
