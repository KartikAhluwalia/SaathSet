# SaathSet
A voice-first fitness companion for Indian families, bringing together adaptive workouts, posture analysis, personalised nutrition and shared family fitness goals. Powered by Sarvam AI.

## Try a workout

You finish one set of dumbbell bench presses and someone takes the bench. Tap **Bench busy? Switch to floor**. SaathSet keeps your first set and changes the next exercise to a floor press. Finish the two remaining sets and the sunrise over Bengaluru or Delhi is complete.

Choose **Buddy** or **Calm**, pick English, Hindi or Kannada, then tap **Start coach** once. Sarvam Bulbul reads a short cue as you log each set or change equipment. For example, after one bench set and two floor sets, Buddy says “One on the bench, two on the floor. Good call changing the plan.”

This prototype tracks one three-set workout. You log sets manually. **Undo last set** corrects the log quietly. Refreshing clears the session.

## Run locally

Use Node.js 22.13 or later and npm.

```sh
git clone https://github.com/KartikAhluwalia/SaathSet.git
cd SaathSet
npm ci
```

The workout and written cues work without an account. To enable speech, create an API key in [Sarvam Indus](https://indus.sarvam.ai/key-management). Create a file named `.env.local` beside `package.json` and replace the placeholder locally.

```dotenv
SARVAM_API_KEY=your_key_here
```

Keep this file out of Git. Start the server with `npm run dev` and open [localhost:3000](http://localhost:3000) or the address printed in the terminal.

## How speech works

The app chooses a written cue based on the completed sets and selected equipment. A Next.js server route validates the cue, language and style before sending the text to Bulbul. The API key stays on the server. The browser can replay its last clip locally. New speech requests can use credits.

## Test the app

Stop the dev server before running the checks. The browser tests use sample audio so you can run them without a Sarvam key.

```sh
npx playwright install chromium --only-shell
npm run check && npm run test:e2e
```

See [TESTING.md](TESTING.md) for the manual voice test and equipment switching checklist.