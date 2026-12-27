# SaathSet

**[Try SaathSet](https://saathset.vercel.app/) · [Watch the short demo](https://youtube.com/shorts/BBcKQmn2tdo) · [Testing guide](TESTING.md)**

*Sarvam Year-End Hackathon · Hit the Gym*

You’ve finished one set. Someone takes the bench. Say **“Bench busy hai”** and SaathSet switches you to a floor press. The first set stays in your log. As you finish each set, the sun rises over Bengaluru or Delhi.

https://github.com/user-attachments/assets/f93399e2-10ca-4240-bf42-33fae901caef

## Try it in a minute

1. Open the [live app](https://saathset.vercel.app/) as a guest. Choose **Start workout**, then **Start coach**. Pick English, Hindi or Kannada.
2. Log a set. Tap **Voice command** and say “bench busy”. Check that your first set still says bench press. Say “set complete” to log the next one.
3. On **Today**, choose **Build a routine**. Try “20 minutes at home, legs, just dumbbells”. Review the choices before you begin. You can also set everything manually.
4. Record reps and optional total weight. Swap a movement, skip the rest timer, or undo a set. Completing either workout marks the day once.

## Why I built it

I live in Bengaluru and my mother lives in Delhi. We have different routines, but I want both of us to be able to talk about a workout in our own words. I started with two everyday interruptions I know well — a crowded gym and a long day at work.

## How it works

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
```

| Interaction | What SaathSet does |
| --- | --- |
| Speak a command | Saaras returns text. A small command parser checks whether the action makes sense for the current press session. |
| Describe your day | Sarvam 105B extracts constraints. You preview changes and choose whether to apply them. |
| Build a routine | A local planner filters 36 movements by equipment and focus. Time, experience and energy affect the number of sets. The weekly split uses your training frequency and completed days. |
| Hear the coach | Bulbul voices short cues in the quick press workout. Replay uses the current clip. Manual controls remain available during an outage. |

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
```

- Keep the Sarvam key server-side. Use a Supabase publishable key for the browser.
- For a fresh Supabase project, run the SQL files in [migrations](supabase/migrations) in filename order. Existing installations with the profile and session tables need only the routines migration.
- Set your Supabase Auth site URL to the deployment URL, allow the local callback, and configure email delivery for public registrations. Add the same environment variables to Vercel before deployment.
- Use HTTPS or localhost for the microphone. Text and buttons work without microphone access.

## Verify a change

```sh
npx playwright install chromium
npm run check && npm run test:e2e
```

The checks cover linting, TypeScript, Vitest, a production build and Playwright on desktop and mobile viewports. Browser tests simulate external services. Follow [TESTING.md](TESTING.md) for the live two-account test.

## Data and limitations

Guest history stays in the current browser. Signing in opens a separate account log. A signed-in profile stores preferences and backdrop. Each local calendar date has one press session and one optional routine. The app fetches the latest 30 session dates. Wait for **Cloud · Saved** before closing the tab. Refresh on another device to load changes. Concurrent edits to the same day use the last save.

Voice requests send audio to Sarvam. Profile and planning requests send the text you submit. SaathSet does not store recordings or free-text check-ins in the workout tables. Spoken set commands and spoken coaching currently belong to the quick press workout. The routine builder accepts spoken preferences and uses manual set logging.

## Next

Family invitations with opt-in progress sharing, a shared walking goal across cities, and meal ideas from family recipes.
