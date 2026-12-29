# Training journal and live coach

Install the browser SDK from the repository root.

```sh
npm install --save-exact @sarvam/voice-agents-sdk@0.0.42
```

Keep both package files in the commit. For account calls, Supabase sign-in and the
20261227000500_notes.sql migration are required. No additional migration is needed.
Dictation and voice connection requests share the existing note quota (40 requests
per account per clock hour, including other note actions). Configure usage limits
in the provider workspace before opening live calls to the public. The browser
timer is a convenience, not a billing safeguard.

## Guest journal

Guests can write, save and delete dated entries on Today. All guests in the same browser profile share these notes. Signing in opens a separate journal and does not import guest notes. Guests can dictate and explicitly request a reflection question. The latter sends the written entry to Sarvam. For guest calls, verify a dedicated agent with no external tools and an enforced call duration of at most two minutes in the provider workspace. Only then set the server variable `SAATHSET_GUEST_AGENT=bounded` and redeploy. This switch records operator confirmation. It cannot configure Sarvam. Leave it unset if you cannot enforce these limits. See [guest quotas](GUEST-PARITY.md).

## Dictate

Use the existing server-side SARVAM_API_KEY with Dictate access.
Open Today → Training journal and select Dictate reflection. Try saying
"I did ten, sorry, eight squats. Next time I want to start earlier."
Choose Finish dictation within 25 seconds. The timer also submits automatically.
Check the number in the draft. Edit it, choose Add to reflection, then Save reflection.
Close and reopen the journal and verify the saved note. Check another date and
switch back. Cancel a second recording before sending and confirm the original
entry remains. Verify deletion with Delete entry.

The app sends audio to Sarvam for dictation and keeps saved text in this browser
under a date and either a guest or account key. Notes do not sync. Signing out leaves saved notes on
the device. Avoid sensitive information on shared computers. Selecting a different
date, closing the journal or navigating away discards unsaved drafts.

## Voice Agents

Create a voice agent in your Sarvam Voice Agents workspace. Choose its voice and
supported languages. Add the following instructions and commit a version before testing.

> You are SaathSet's workout reflection coach. Start by asking what went well today.
> Speak in the user's preferred supported language. Keep turns short. Ask one
> question at a time. Reflect back one thing the user said, then help them choose
> one small habit for the next session. Never claim you saw the workout, know
> their journal, logged a set or changed their plan. Never give medical advice,
> judge their body or pressure them to train. End with a brief recap.

Use a dedicated agent without external tools. Check the workspace's recording and
retention settings. Set a provider-side call limit where available. Use the agent
workspace credentials for the committed app. Add the following values locally
in .env.local and in Vercel project environment variables. Never commit the key.

```dotenv
SARVAM_AGENT_API_KEY=
SARVAM_AGENT_ORG_ID=
SARVAM_AGENT_WORKSPACE_ID=
SARVAM_AGENT_APP_ID=
```

Restart the development server or redeploy. The server returns only the three
identifiers to configure the SDK. An eligible user can request a single-use
connection via the server proxy. Without all four values the button stays hidden.
Keep signed URLs, session tokens and browser console logs out of public demos.

On localhost or HTTPS, open Today → Training journal → Talk to coach.
Allow microphone access. Try "I finished one set today and want to come back tomorrow."
Check for a spoken reply and a follow-up. End the call and check the microphone
indicator turns off. Retry and switch tabs to check automatic shutdown.
The call streams audio directly to Sarvam. No written journal or workout history
is automatically sent. Calls may be recorded under the agent workspace policy.
The browser ends the session after two minutes, including connection time.

## References

- [Dictate clip API](https://docs.sarvam.ai/api-reference/dictate/clip)
- [Voice Agents Web SDK](https://docs.sarvam.ai/voice-agents/deploy/sdks/web)
