# Plan a week with Sarvam Indus Cowork

## Google Calendar via Cowork (default)

Open [Cowork connectors](https://indus.sarvam.ai/indus/connectors), select Google Calendar and review the requested permissions before connecting. In SaathSet go to Today → Weekly recap → Plan the following week with Cowork. Select your days, time and duration. Review the dates and device time zone in the prompt. Copy it into a new Cowork chat with Google Calendar enabled.

Cowork checks availability after you send the prompt. Verify that a connector call ran and compare the result against your calendar. SaathSet receives no Google credentials or calendar data. This is a manual handoff. The prompt requests a preview only. The built-in workflow does not require a custom MCP server.

## Optional SaathSet MCP connector

SaathSet exposes one read-only scheduling tool through a stateless MCP endpoint. The user chooses which weekly totals and availability to share by copying a visible prompt. Cowork calls the tool and returns a calendar download. Importing events is a separate user action.

### Connect once

1. Deploy to the production domain. The connector and download URLs in this build target saathset.vercel.app.
2. Open [Indus Cowork](https://indus.sarvam.ai/indus) and add a personal custom connector named SaathSet. Use Streamable HTTP where available, server URL `https://saathset.vercel.app/api/cowork` and no authentication.
3. Test the connection. Verify that `plan_saathset_week` appears and enable it for your chat or agent.

### Try it

1. Open **Today → Weekly recap → This week → Plan the following week with Cowork**.
2. Switch Connector to SaathSet MCP. Select Monday, Tuesday, Wednesday and Friday with three sessions of 30 minutes starting at 07:00.
3. Review the text, copy it and paste it into Cowork. Check the tool call before trusting the link.
4. Expect Monday, Wednesday and Friday from 07:00 to 07:30. The planner minimises the sum of squared gaps, including the gap back to Monday in a repeating week. Ties favour the first matching subset.
5. Open the returned link and preview the three events in a calendar app. Times are local to the importing calendar. Import once if wanted. No account or calendar is modified by the connector.

### MCP privacy and verification

The prompt contains the selected week's start date, set and day counts and schedule preferences. The connector takes only a Monday, available weekdays, session count, time and duration. Anyone with the generated URL can read the schedule parameters. No profile, Supabase token, journal, audio or API key is required. The endpoint cannot read training records.

A browser GET on the MCP address returns 405 by design. To check tool discovery from Terminal after deployment, run

```sh
curl -sS https://saathset.vercel.app/api/cowork \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

If the connector is unavailable in your workspace, tool discovery alone does not demonstrate a live Cowork run.
