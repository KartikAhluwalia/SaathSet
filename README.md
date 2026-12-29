# SaathSet

**Har set mein, aapke saath.**

A voice-enabled workout journal for Indian households. Plan a session, adapt it at the gym, log meals and encourage family across cities.

**[Try SaathSet](https://saathset.vercel.app/) · [▶ Watch the 2-minute demo](https://saathset.vercel.app/saathset-demo/SaathSet.mp4) · [Testing guide](TESTING.md)**

*Sarvam Year-End Hackathon · Hit the Gym*

[![Watch the SaathSet demo • 2 minutes](public/saathset-demo/cover.jpg)](https://saathset.vercel.app/saathset-demo/SaathSet.mp4)

**[▶ Play the full demo](https://saathset.vercel.app/saathset-demo/SaathSet.mp4)** · [Watch the YouTube Short](https://youtube.com/shorts/BBcKQmn2tdo)

Only 20 minutes after work? Watch SaathSet turn a Hinglish check-in into a shorter session, count curls on camera and plan next week’s workouts with Sarvam Cowork.

You’ve finished one set. Someone takes the bench. Say **“Bench busy hai”** and SaathSet switches you to a floor press. The first set stays in your log. Each set advances the Bengaluru or Delhi scene.

## Try SaathSet in 60 seconds

1. **0–10 seconds** — Open [SaathSet](https://saathset.vercel.app) as a guest. Switch Bengaluru to Delhi. Tap the sun or moon to see the city at night.
2. **10–30 seconds** — Choose **Start workout**. After a set, tap **Log set 1**, then **Bench busy? Switch to floor**. Check that the first set still says bench press. Use **Undo last set** to correct a mistake.
3. **30–45 seconds** — Choose Hindi or Kannada and tap **Start coach** for audio if the service is enabled. With microphone permission, try **Voice command** and say “Back to bench”. The manual switch works without audio.
4. **45–60 seconds** — Return to **Today → Build a routine**. Choose Home, Bodyweight and Legs. Change the minutes to see the preview adapt. Or try **Camera rep counter** with a side view for squats.

Completed sessions offer **Share workout card → Download PNG**. Only log sets you actually completed. See the [recording checklist](DEMO-CHECKLIST.md) for the longer walkthrough.

## Why I built it

I live in Bengaluru and my mother lives in Delhi. We have different routines, but I want both of us to be able to talk about a workout in our own words. I started with two everyday interruptions I know well — a crowded gym and a long day at work.

A rigid plan can fall apart when equipment is busy, time runs short or the person you train with lives far away. SaathSet preserves earlier sets when a plan changes. A shared walk link works across cities and spoken cues let family members choose different languages.

## What you can try

| Area | Guest | With an account and configured services |
| --- | --- | --- |
| Today | City, theme, profile, Quick log, journal dictation, reflection questions and weekly recap | Cloud workouts and profile. Guest live coach requires a bounded agent. |
| Train | Check-in, commands, coach, custom routines, reviewed PDF or photo import, exercise suggestions, camera and achievement cards | Saved workouts sync after refresh |
| Meals | Type or dictate meals, estimate macros, format recipes and use From my kitchen. Save locally. | Cloud history and opt-in recipe sharing |
| Family | Prepare, translate and hear encouragement drafts. Share a walk link with an optional weekly count. | Invitations, private goals, progress and sent notes |
| Scheduling | Weekly recap → Cowork prompt and optional MCP schedule | Calendar permissions belong to Cowork. Paid audio recap is limited to the configured owner. |

The interface is in English. English, Hindi and Kannada have authored coach lines. Bengali, Gujarati, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu use translated coach lines. Family playback offers the same eleven choices. Voice commands request English transcription or translation. Recognition of a particular mixed-language phrase depends on the provider. Live agent languages depend on the configured agent.

## How it works

Next.js App Router, React, TypeScript, CSS, browser MediaRecorder, Web Audio, Canvas, MediaPipe Tasks Vision and Supabase form the application stack. Biome, Vitest and Playwright cover development checks.

```mermaid
flowchart TD
    UI["SaathSet · Next.js and React"]
    UI -->|Guest| G["Browser storage"]
    UI -->|Sign in| A["Supabase Auth"]
    A -->|User session| D["Postgres · owner-only row policies"]
    UI -->|Profile and daily log| D
    UI -->|Voice or text| API["Next.js server routes"]
    API -->|Audio| S["Saaras · transcription and translation"]
    API -->|Check-in or preferences| M["Sarvam 105B · structured fields"]
    API -->|Coaching cues| B["Bulbul · speech"]
    UI --> R["TypeScript workout rules"]
    R --> L["Exercise selection, swaps and set history"]
    UI -->|Camera frames| P["Local MediaPipe pose tracker"]
    API -->|Quota-checked requests| F["Document AI, Dictate, Prism, translation and recipe tools"]
    API -->|Call authorisation| V["Voice Agents"]
    UI -->|Signed audio connection| V
    API -->|Owner only| T["Content Studio dubbing"]
    UI -->|User copies prompt| C["Indus Cowork"]
    C -->|Optional custom connector| MCP["Read-only scheduling tool and ICS download"]
```

| Interaction | What SaathSet does |
| --- | --- |
| Speak a command | Saaras returns text. A small command parser checks whether the action makes sense for the current press session. |
| Describe your day | Sarvam 105B extracts constraints. You preview changes and choose whether to apply them. |
| Build a routine | A local planner filters the movement library by equipment and focus. Time, experience and energy affect the number of sets. The weekly split uses your training frequency and completed days. |
| Hear the coach | Bulbul voices short cues in the quick press workout. Replay uses the current clip. Manual controls remain available during an outage. |

### Sarvam integration evidence

The repository implements 105B Conversations and Qwen through Token Factory, Prism, Saaras, Bulbul, Dictate, Mayura, Document AI, Voice Agents and Content Studio. Tests verify local contracts with provider fixtures. The read-only Cowork MCP and calendar handlers run locally. A live [guest pantry check](GUEST-PARITY.md) verified recipe generation, review and local persistence. Other live Sarvam flows, deployed account policies and external connector calls require separate checks. See [the integration matrix](SARVAM-INTEGRATIONS.md) for the evidence and limits for each product.

## Run locally

Use Node.js 22.13 or newer. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Guest logging and manual planning work without credentials. For voice and cloud features, create an ignored `.env.local` file and restart the server.

```dotenv
SARVAM_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SARVAM_AGENT_API_KEY=
SARVAM_AGENT_ORG_ID=
SARVAM_AGENT_WORKSPACE_ID=
SARVAM_AGENT_APP_ID=
SAATHSET_STUDIO_USER_ID=
```

- Keep the Sarvam key server-side. Use a Supabase publishable key for the browser.
- For a fresh Supabase project, run the SQL files in [migrations](supabase/migrations) in filename order. For an existing project, compare migration history and apply only missing migrations after review. Family, notes, feature quotas and kitchen sharing require their own migrations.
- Set your Supabase Auth site URL to the deployment URL, allow the local callback, and configure email delivery for public registrations. Add the same environment variables to Vercel before deployment.
- Use HTTPS or localhost and allow microphone or camera access only for features you choose. Text and manual logging remain available. The model and WebAssembly files are bundled under `public/pose` and requested when tracking starts.
- The agent settings and Studio owner ID are optional. See [voice setup](VOICE-SETUP.md) and [Cowork setup](COWORK.md). Use a separate signed-in account for the family walkthrough. Wait for email confirmation if required.
- See [guest access and quotas](GUEST-PARITY.md) for optional shared rate limits and live coach setup. Configure provider spending caps before public use. No production secrets are needed for the manual guest flow.

## Verify a change

```sh
npx playwright install chromium
npm run check && npm run test:e2e
```

The checks cover linting, TypeScript, Vitest, a production build and Playwright on desktop and mobile viewports. Browser tests simulate external services. Follow [TESTING.md](TESTING.md) for the live two-account test.

## Data and limitations

Guest history stays in the current browser. Signing in opens a separate account log. A signed-in profile stores preferences and backdrop. Each local calendar date has one press session and one optional routine. The app fetches the latest 30 session dates. Wait for **Cloud · Saved** before closing the tab. Refresh on another device to load changes. Concurrent edits to the same day use the last save.

Voice requests send audio to Sarvam. Profile and planning requests send the text you submit. SaathSet does not store recordings or free-text check-ins in the workout tables. Spoken set commands belong to the quick press workout. The builder accepts spoken preferences. Supported routine exercises also offer camera counting and voice cues. Every camera count needs review before saving.

### Privacy and known limitations

- Quick log and journal entries remain in this browser even when signed in. Sign-out leaves local notes on the device. Guests sharing a browser profile share guest data. Routine and press logs use device-local dates. Shared family totals use IST.
- Camera frames stay on device. MediaPipe can send usage metrics. Use a side view for squats, curls, push-ups (including kneeling) and wall push-ups. Face the camera for jumping jacks, two-arm shoulder presses and standing knee lifts. Each knee lift counts separately. Review the count before saving. Standalone camera counts are separate from your set log.
- Import sends the whole selected file to Document AI. Remove personal details first. Use PDF, JPG or PNG up to 3 MB. Check all extracted rows. Submitted journal audio, notes and meal text go to applicable services. Agent calls may be recorded under workspace policy.
- Meal energy is derived from available macro estimates. Portions and results vary. Only share recipes you intend to disclose. Walk links reveal time, duration and any optional count to anyone with the link.
- Session cards include only the workout label, date and available totals. Elapsed time requires an uninterrupted visit from before the first set. Native sharing requires file support. PNG download is available separately.
- Cowork requires a manual prompt handoff. The public MCP tool generates a proposal and an ICS link. Only import a calendar after reviewing times. Anyone with the calendar URL can read its parameters.
