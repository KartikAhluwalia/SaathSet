# SaathSet · Workout and voice tests

## Run the app

Use Node 22.13 or later with npm. From the repository root, run `npm ci` once, then
`npm run dev`. Open the local address printed in the terminal.
Workout logging and automated tests run without an API key. Open Train to log sets. Refresh restores today’s session on the same browser.

## How to review this change

1. Start with the six examples in `src/workout/session.test.ts`. Run `npm test`.
2. Read `src/workout/session.ts`. The selected movement and completed sets
   have different jobs. Each log entry captures the movement at the time of the tap.
3. In `src/app/page.tsx`, find the three actions sent by the buttons.
   The page derives the count from the log, so a swap cannot reset the count.
4. Confirm the browser behaviour using the checklist below.

| Action | Expected result |
| --- | --- |
| Open a fresh page | 0 of 3 sets, bench press, undo disabled |
| Log the first set, then choose “Bench busy?” | 1 of 3, first set still a bench press, floor press selected |
| Log sets 2 and 3 | Bench, floor, floor. Further logging is disabled |
| Undo, switch back to bench, log again | Bench, floor, bench |
| Refresh | Restores today’s session |

## Before committing

Stop the dev server with Control+C. Run `npm run check` to check formatting,
lint, TypeScript, unit tests and the production build. If formatting fails,
run `npm run format`, inspect the changes and check again.

For browser tests, run `npx playwright install chromium --only-shell` once.
After a successful build, run `npm run test:e2e`. This starts its own local
production server on port 3141 and runs fifteen scenarios at two viewport sizes.
For an existing Chromium executable, set CHROMIUM_PATH to its absolute path instead.

Review staged files with `git diff --cached --stat` and
`git diff --cached --check`. Read the source diff before committing.
Keep credentials, local environment files, recordings and generated files out of Git.

## Try a coached session with Sarvam Bulbul

1. Create or edit `.env.local` beside `package.json`. Add `SARVAM_API_KEY=your_key`,
   replacing the placeholder locally. Use a server-only variable and keep this file out of Git.
2. Confirm `git check-ignore .env.local` prints the filename, then restart `npm run dev`.
3. Choose Buddy and Hindi. No audio should play until you tap Start coach.
   Listen once, then log set 1. The coach should speak without another tap.
4. Switch to the floor. The next cue should name the floor and acknowledge
   your first set. Log the last two sets. Listen for one bench and two floor sets.
5. Undo the last set. The text should go back and the voice should stay quiet.
   Change to Calm and listen for a different voice, pace and wording.
6. Tap Mute and log a set. Text updates should continue without voice requests.
   Reloading the page starts a fresh session with sound off.
7. Confirm successful requests in the Sarvam usage dashboard. Live calls
   may use credits. Automated tests use fixtures and require no paid calls.

The app selects written cues locally from the logged presses and the next
exercise. The server checks the cue ID, language and style. Only the matching
text and voice settings go to Bulbul. Set logs and city selections stay local.
The browser can replay its last clip without a network request. The server
also reuses successful audio within a process. A server restart or another
instance can trigger new synthesis. For public deployment, set a spending limit
or enforce shared rate limits. The current endpoint is intended for local testing.

## Voice commands with Saaras

Use localhost or HTTPS. The same server-side key enables both speech APIs.
Automated tests use a synthetic microphone and mocked API responses. To verify
recognition in a real browser, allow microphone access and use one command at
a time. Tap **Voice command** for each clip. Send early or wait five seconds.
Cancel during recording to discard the clip before upload.

1. Log a bench set, then say “bench busy hai”. Expect the floor press and one
   completed bench set. Repeat the command and check that the floor stays selected.
2. Say “set done”. The second row should show a floor press.
3. Say “undo last set”. Only the floor set should disappear.
4. Say “back to bench”. The next exercise should be the bench press.
5. Deny microphone permission or cancel recording. The buttons still work.

The server forwards a short audio clip to Saaras in translation mode. It
returns the English transcript for local matching against fixed phrases.
Unexpected wording can fail to match. Recognition errors are possible.
The app does not save recordings or transcripts. Live commands can cost credits.
Add shared usage limits to both speech routes before public deployment.

## Adapt a session with Sarvam 105B

1. Start a fresh session and log a bench set. Choose **Adjust plan**.
2. Type “Aaj energy kam hai, bench busy hai, 15 minutes hain.” Select
   **Preview plan**. Expect low energy, 15 minutes and one remaining floor set.
   The tally should still read 1 / 3. Decline the preview and check the log.
3. Repeat and choose **Apply plan**. Expect 1 / 2, then log the floor set.
   Check the finished sunrise and the two different exercises. Undo the last
   set and confirm the earlier bench set is still there.
4. A voice command outside the quick-command list can open an editable draft.
   Review the transcript before sending it for a preview. The recording limit
   is still five seconds. Use the text field for a longer request.

The preview uses the existing server key. Only the check-in goes to the chat
model. A live preview can use credits. Keep private details out of the text.
The app matches time, equipment and energy to a limited bench/floor session.
It never adds sets. Low energy or up to five minutes caps the offer at one
remaining set. Up to 15 minutes caps it at two. These are prototype choices,
not estimates of exercise duration. Use Reset session to clear today’s log.

### Training profile

Open **Set up my profile** on Today or below the voice controls. Record a short introduction
or type “I train four days per week for 45 minutes to build muscle. Coach me in Hindi.”
Check the transcript before Autofill. Correct the days, save and reload. Verify the
coach language and the weekly summary. Editing or removing a profile should leave
any sets already logged in the open session untouched. Refresh preserves sets.
Manual setup needs no API calls. Only the confirmed fields persist in this browser.

## Today and Train

Open / for Today and /#train for the workout. Set a weekly target in your
profile. Choose a city, log one bench set, switch to floor and refresh.
Check that Today offers Resume workout. Complete the session and check
that one day is marked. Undo the last set and verify the mark disappears.
A shortened, completed session counts as one day too.

Dates use the device calendar, Monday to Sunday. This version keeps one
session per local date in the current browser. Reset session asks before
clearing today's entry. Profiles and training history are separate. Removing
a profile does not erase history. Clear site data to erase all local records.

## Optional Supabase accounts

For a fresh project only, run supabase/migrations/20261227000100_saathset.sql once.
Skip this if SaathSet-12.sql already passed. Keep row-level security enabled.
Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
(sb_publishable_...) to .env.local and the deployment environment before building.
Keep SARVAM_API_KEY server-only. Never use admin keys in browser variables.
Set the Supabase Auth site URL to your deployment and allow http://localhost:3000/
for local confirmation redirects. Configure custom SMTP before inviting outside users
if confirmation is enabled. For testing, create two confirmed test users in Auth.

Run npm run check and npm run test:e2e. Browser account tests mock Auth and
REST and skip when cloud controls are absent. They do not verify a live project.

1. Choose Delhi as a guest. Sign in as A. Expect a clean account on first use.
2. Save a profile and choose a backdrop. Log one set, switch to floor and log another.
3. Wait for Cloud · Saved. Sign in as A on a second device. Check the name,
   backdrop, mixed log and next set. Reload to fetch changes. Use one writer at
   a time because the last save for a given day wins.
4. Sign out. Check guest data is unchanged. Sign in as B and verify A's information
   is absent. Sign back in as A, reset today's workout, then reload to verify removal.
5. Try offline logging on A. Retry after reconnecting before reloading or leaving.
   Pending edits are only held in memory. Guest data stays in the original browser.
   Only saved profiles persist backdrop choices across devices. We load the latest
   30 session dates. Neither voice recordings nor check-in text are saved to these tables.

## Routines

Apply the routines SQL migration before using cloud saves. Verify the output
contains routine and jsonb. An older project with the two original tables
only needs the second migration.

1. In a guest press workout log one bench set. Go to Today and build a routine.
2. Enter “20 minutes, push, dumbbells” and review the extracted fields. With no
   API key, select the same settings manually. Start and log 8 reps with 12.5 kg.
3. Skip rest and switch exercise. Reload. The log should retain the original
   movement, weight and reps. Train should still show the original bench set.
4. Reset only the routine. Create a three-minute bodyweight routine, log a set
   and return to Today. Verify the day counts once. Undo and verify it reverses.
5. Repeat with a test account. After Cloud · Saved, sign in on a second device
   and check Resume routine. A different test account should have its own log.

## Quick workout coach languages

Use Train → Coach language → Start coach. English, Hindi and Kannada are authored
cues. Bengali, Gujarati, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu
use Mayura (modern-colloquial) followed by Bulbul. Apply the profile languages migration before deployment. Save language in Edit profile to persist it.

Verify each language on a real deployment with audio on. Check that the first
caption and spoken cue match the selected language, log a set, then switch to
the floor. Check that the new cue matches the current exercise. Try replay and
mute. A failure must leave the manual log usable. Automated tests mock both
services and cannot establish fluency or actual API availability.

## Family notes and trainer sheets

Apply the notes migration after the family migration. Use two connected test accounts.
Record or type a short English note. Check tone (Prism) and request a warmer wording
(Qwen via Token Factory). Neither action sends a note. Review, send, refresh from the
other account and prepare Hindi audio (Mayura and Bulbul). Verify replacement, removal
and disconnect. Saaras translates recorded input to English. Only the latest text per
direction is kept in the database. AI tools send text to Sarvam on request.

As a guest and again with an account, open Build a routine → Import a trainer’s sheet. Choose a non-sensitive
PDF, JPEG or PNG up to 3 MB. Check no upload happens until Read sheet. The entire
file goes to Document AI. Compare the first session with the original. Only six
distinct exercises are supported. Check names, 1–4 sets and a single rep target.
Use Bodyweight squat (1 × 8) and Glute bridge (2 × 10). Start the reviewed session,
log 7 actual reps, then verify Glute bridge has two sets left. Reload, finish both,
check Today, then undo. Check unsupported movements need manual selection.
If only preferences are available, replace the request and review before using 105B.
For failed scans, enter preferences manually.
Per signed-in account per clock hour: five scan attempts and forty note AI actions.
Live API access, costs and voice quality require manual verification.

## Meals · Patch 21

Run supabase/migrations/20261228000100_kitchen.sql once after the family and notes migrations.
Run the [guest parity checks](GUEST-PARITY.md) before a demo. Guest entries are browser-local and shared across guests on that browser. Signed-in history shows
the most recent 50 private entries. A shared recipe is a separate copy, one per connection per
sender. Stop sharing or disconnect to remove it. Deleting a private entry does not retract copies.

1. In Meals log a portioned meal, save, reload, then delete. Verify a second account cannot see it.
2. Speak an introduction to a recipe, append another recording and correct the English transcript.
   Format, edit, and save. Confirm that no sharing occurred. Open Family table and share with one
   connection. Refresh on that account and verify the recipe. Stop sharing and refresh again.
3. From my kitchen: try paneer, cumin and spinach. Review the suggestion before saving.
4. Voice uses Saaras. The signed-in AI actions use 105B and share the notes quota of 40 requests
   per account per hour. Estimates are model-generated and vary with portion assumptions.
   API tests mock responses. Check availability and transcription with a real account.

## Camera rep counter

Install @mediapipe/tasks-vision 1.5.0. Run node scripts/prepare-pose.mjs from the
repository root to prepare public/pose (curl required for the first download).
Commit the five public files with the package manifest and lockfile so Vercel serves
the same model and runtime. The pinned Pose Landmarker Lite model comes from Google.
Keep the MediaPipe LICENSE and NOTICE files. No database migration.

Open Today → Camera rep counter on localhost or HTTPS. Select an exercise, grant
camera access, and use the suggested viewing direction. Check three known cycles
at a comfortable pace against the count. Occlude a joint halfway through a cycle:
the interrupted cycle should not count. Stop, navigate away and background the tab
in separate runs. Check that the camera indicator clears each time. Test denial
and retry, voice on/off, and the manual log. Optional Sarvam cues send cue IDs,
language and style. Frames remain in the browser. See /pose/NOTICE for SDK metrics.

These are heuristic motion counts using 2D landmarks. Angles and counts depend
on camera placement. This is a separate practice view with no automatic set logging.
Browser tests use a synthetic video stream and the real local model. Test physical
movements on the target device before demonstrating.

## Routine camera · Patch 25

Start the sample trainer sheet. For Bodyweight squat, select Train with camera.
Confirm the exercise, next movement and 0 / 8 reps appear. Stand sideways with
one full leg in view. Check optional voice cues in your preferred language.
Compare actual reps to the count. At the target, the camera should turn off.
Review, correct the count and save. Only Save set should advance the routine.
Glute bridge uses manual logging. Verify rest, refresh, undo and Today progress.

Try cancelling mid-set, denying camera access and navigating away. No unconfirmed
set should be recorded. Check ordinary Legs routines without sheet targets by
reviewing a partial count. Also try Hammer curl or Bicep curl from the side
and Jumping jack from the front. The standalone counter remains independent.
