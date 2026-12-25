# SaathSet · Equipment swap

## Run the app

Use Node 24 and npm. From the repository root, run `npm ci` once, then
`npm run dev`. Open the local address printed in the terminal.
This milestone needs no account, API keys or database. Reloading clears the session.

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
| Refresh | Starts a fresh session |

## Before committing

Stop the dev server with Control+C. Run `npm run check` to check formatting,
lint, TypeScript, unit tests and the production build. If formatting fails,
run `npm run format`, inspect the changes and check again.

For browser tests, run `npx playwright install chromium --only-shell` once.
After a successful build, run `npm run test:e2e`. This starts its own local
production server on port 3141 and runs one scenario at two viewport sizes.
For an existing Chromium executable, set CHROMIUM_PATH to its absolute path instead.

Review staged files with `git diff --cached --stat` and
`git diff --cached --check`. Read the source diff before committing.
Keep credentials, local environment files, recordings and generated files out of Git.
