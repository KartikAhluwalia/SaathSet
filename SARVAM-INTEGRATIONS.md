# SaathSet integration audit

Patch 37.3 verified one [live pantry request](GUEST-PARITY.md) in the local production build. Other Sarvam checks use fixtures. No production account login, connector installation or live dubbing job was attempted. A passing route test verifies the application contract with local fixtures. It cannot establish model access, provider acceptance, available credits, latency or output quality. Browser checks use local Chromium and controlled inputs.

## Configuration

| Group | Vercel environment names |
| --- | --- |
| API | `SARVAM_API_KEY` |
| Account | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Agent | `SARVAM_AGENT_API_KEY`, `SARVAM_AGENT_ORG_ID`, `SARVAM_AGENT_WORKSPACE_ID`, `SARVAM_AGENT_APP_ID` |
| Studio owner | `SAATHSET_STUDIO_USER_ID` |

Only the two public Supabase settings belong in the browser build. The agent config endpoint returns the three workspace identifiers when configured. API keys stay server-side. Account features need the migrations in [supabase/migrations](supabase/migrations). Review [Supabase row security guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) when verifying the deployed project.

## Product matrix

Paths are relative to `src/app/`. Each listed API handler lives at `api/<route>/route.ts`. “Unverified” below means the provider runtime is unverified. The local mock tests do exercise request and response handling. See [Sarvam's Token Factory chat API](https://docs.sarvam.ai/api/token-factory/chat-completions) for the V2 model family and endpoint.

| Category | User action and source | Actual implementation | Config | Status and evidence |
| --- | --- | --- | --- | --- |
| Sarvam 105B | Check-in in `planner.tsx`, introduction in `profile.tsx`, builder in `routine-panel.tsx`, nutrition and recipes in `kitchen.tsx`, exercise suggestions and reflection questions | `/api/plan`, `/api/profile`, `/api/routine` use `api/extract.ts`. Meals use `/api/assist` and `api/assist/kitchen.ts`. POST `/v2/chat/completions`, model `sarvam-105b-conversations`. Local rules validate fields and choose movements. | API | Live pantry and local save verified once. Plan, profile, alternative selection, journal questions and meal estimates use fixtures. |
| Token Factory | Family → Notes → Suggest warmer wording in `extras.tsx` | `/api/assist` rewrite calls V2 chat with `qwen38-27b`. The 105B calls also use V2. No model provisioning UI. | API | Implemented, unverified. Rewrite fixture and editable suggestion tested. |
| Sarvam Prism | Check tone in `extras.tsx` | `/api/assist` tone posts to `/v2/systemone` using `sarvam-prism`. Accepts warm, pressure or neutral. | API | Implemented, unverified. Pressure response tested. |
| Saaras | `use-recorder.ts` for commands, profile, preferences, Quick log, Meals and family notes | `/api/command` → `/speech-to-text` with `saaras:v4`, language unknown, translate mode. Returns English text. | API | Implemented, unverified. Bounded upload and local browser capture tested. |
| Bulbul | `use-voice.ts`, `coach.tsx`, `form-coach.tsx`, `extras.tsx`, `weekly-report.tsx` | `/api/coach`, `/api/assist` listen, `/api/studio` → `/text-to-speech`, `bulbul:v3`. Fixed cue cache, family audio and English dub input. | API, authenticated Studio owner for dub | Implemented, unverified. WAV playback and cue replacement tested with fixture audio. |
| Dictate | Training journal → Dictate reflection in `reflection.tsx` | Audio to `/api/assist` → `/v2/dictate`. Auto language and vocabulary. Degraded responses present the raw transcript for review. | API | Implemented, unverified. Normal, degraded and empty responses tested. |
| Mayura / Translate | Coach captions and family Listen in | `/api/coach` and `/api/assist` → `/translate`, `mayura:v1`, English source, modern-colloquial. Fixed English, Hindi and Kannada coach lines bypass translation. | API | Implemented, unverified. Translation before speech and stale response handling tested. |
| Document AI | `extras.tsx` Sheet, `../workout/sheet.ts` | `/api/assist` uploads PDF, JPEG or PNG to `/doc-ai/v1/job/extract`, polls job status and reads results. First session, up to six editable movements. | API | Implemented, unverified. Signature rejection, partial results and review tested. |
| Voice Agents | Journal → Talk to coach in `reflection.tsx` | Browser SDK with `/api/voice/config` and `api/voice/[...path]/route.ts`. A single configured app gets a signed call URL from `apps.sarvam.ai/api/app-runtime`. SDK streams directly. | Agent + account or bounded guest configuration | Implemented, externally configured, unverified. Config, signing guards, failure UI and simulated WebSocket connection and closure tested. Requires a committed agent version. |
| Content Studio | Weekly recap → Create paid dub in `weekly-report.tsx` | Owner-only `/api/studio` synthesises an English WAV, creates `/dubbing/jobs`, uploads audio, starts and polls the job and retrieves its export link. | API + Account + Studio owner | Implemented, unverified. Owner checks and job flow tested with fixtures. No paid job created. |
| Cowork | `cowork.tsx`, `../workout/schedule.ts`, `api/cowork/route.ts`, `api/cowork/calendar/route.ts` | Manual prompt handoff to Indus. Stateless POST `/api/cowork` exposes only `plan_saathset_week`. GET `/api/cowork/calendar` produces floating-time ICS. | None in app. Connect Google Calendar or custom MCP in Cowork. | Local discovery, tool execution and ICS verified. External connector unverified. Direct Google Calendar access and automatic booking are not integrated. |

## Release checks

- Test one real input per enabled row with permission and a spending limit. Inspect output in the UI. Keep tokens, signed URLs, logs, account details and private documents off camera. Confirm the actual response before naming a model in the recording.
- Apply pending migrations and verify isolation with two accounts. The checked-in `use_feature` RPC allows five sheet attempts and forty shared note-class calls per account per clock hour. The shared pool includes journal dictation, kitchen AI, family AI and agent signing. Confirm these limits in the target database.
- See [guest quotas](GUEST-PARITY.md) for server limits and optional shared counters. Configure deployment rate limits and provider spending caps. The cue cache is process-local. Agent duration in the UI is not a billing limit.
- Confirm [agent settings](VOICE-SETUP.md), retention and [Cowork connector permissions](COWORK.md). Studio is separately owner-gated. Never retry a paid job until its provider status is known.
