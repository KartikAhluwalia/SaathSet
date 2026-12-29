import { expect, test } from "@playwright/test";
import { fakeMic, silentClip } from "./audio";

test("pantry uses explicit guest operations and keeps guest data separate across account changes", async ({
  page,
}) => {
  let account = false;
  const rows: object[] = [];
  const calls: string[] = [];
  await page.route("**/auth/v1/**", (r) =>
    r.request().url().includes("/logout")
      ? r.fulfill({ status: 204 })
      : r.fulfill({
          json: {
            access_token: "mock",
            refresh_token: "test",
            expires_in: 3600,
            token_type: "bearer",
            user: { id: "one", email: "one@example.com" },
          },
        }),
  );
  await page.route("**/rest/v1/**", (r) => {
    expect(account).toBe(true);
    const url = r.request().url();
    if (url.includes("family_action")) return r.fulfill({ json: { members: [] } });
    if (url.includes("kitchen_entries")) {
      if (r.request().method() === "GET") return r.fulfill({ json: rows });
      const row = {
        ...r.request().postDataJSON(),
        id: "one",
        created_at: new Date().toISOString(),
      };
      rows.push(row);
      return r.fulfill({ json: row });
    }
    return r.fulfill({ json: [] });
  });
  await page.route("**/api/assist", (r) => {
    const headers = r.request().headers();
    expect(headers.authorization).toBe(account ? "Bearer mock" : undefined);
    expect(headers["x-saathset-guest"]).toBe(account ? undefined : "1");
    const { action, text } = r.request().postDataJSON();
    if (action === "meal")
      return r.fulfill({
        json: { card: "Rice\nRough estimate · Protein 4 g · Carbs 32 g · Fat 2 g" },
      });
    if (action === "tone") return r.fulfill({ json: { tone: "warm" } });
    if (action === "reflection")
      return r.fulfill({ json: { question: "Did you enjoy the session?" } });
    expect(action).toBe("pantry");
    calls.push(text);
    if (calls.length === 1) return r.fulfill({ status: 429 });
    return r.fulfill({ json: { card: `${text} salad\n\n• ${text}\n\n1. Toss` } });
  });
  await page.route("**/api/voice/config", (r) =>
    r.fulfill({ body: "null", contentType: "application/json" }),
  );
  await page.route("**/api/plan", (r) =>
    r.fulfill({ json: { minutes: 15, energy: "low", equipment: "floor" } }),
  );
  await page.route("**/api/routine", (r) => r.fulfill({ json: { equipment: "Dumbbells" } }));
  await page.goto("/#meals");
  const pantry = async (text: string) => {
    // Run the same independent actions before and after both identity transitions.
    const tab = (name: string) =>
      page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
    await tab("Today");
    await page.getByText("Training journal", { exact: true }).click();
    await expect(page.getByText("Dictate reflection")).toBeEnabled();
    await page.getByRole("textbox", { name: "Reflection", exact: true }).fill("Trained today");
    await page.getByText("Suggest a reflection question").click();
    await expect(page.getByText("Did you enjoy the session?")).toBeVisible();
    await page.getByRole("link", { name: /Camera rep counter/ }).click();
    await expect(page.getByText("Start camera")).toBeEnabled();
    await tab("Today");
    await page.getByText("Build a routine").click();
    await expect(page.getByText("Import a trainer’s sheet")).toBeVisible();
    await page.getByLabel("What works today?").fill("Dumbbells");
    await page.getByText("Use my request").click();
    await expect(page.getByLabel("Available equipment")).toHaveValue("Dumbbells");
    await tab("Train");
    await expect(page.getByRole("button", { name: "Voice command" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Start coach" })).toBeEnabled();
    await page.getByRole("button", { name: "Adjust plan" }).click();
    await page.getByLabel("How’s today looking?").fill("15 minutes, bench busy");
    await page.getByText("Preview plan").click();
    await expect(page.getByText("Apply plan")).toBeVisible();
    await tab("Family");
    await page.getByText("Draft encouragement").click();
    await page.getByLabel(account ? "Draft in English" : "English note").fill("Great effort");
    await page.getByRole("button", { name: "Check tone" }).click();
    await expect(page.getByText("This sounds encouraging.")).toBeVisible();
    await tab("Meals");
    await page.getByLabel("What did you eat?").fill("Rice");
    await page.getByText("Estimate meal").click();
    await expect(page.locator(".preview")).toContainText("162 kcal");
    page.once("dialog", (d) => d.accept());
    await page.getByText("From my kitchen", { exact: true }).click();
    const draft = page.getByLabel("What do you have?");
    await draft.fill(text);
    const generate = page.getByText("Suggest a dish");
    await generate.click();
    if (text === "Cucumber") {
      await expect(page.getByText(/Usage limit/)).toBeVisible();
      await expect(draft).toHaveValue(text);
      await generate.click();
    }
    await expect(page.locator(".preview .recipe-card")).toContainText("1. Toss");
    await expect(page.locator(".entries")).not.toContainText(text);
    await page.getByRole("button", { name: "Save recipe", exact: true }).click();
    await expect(page.locator(".entries")).toContainText(text);
  };
  await pantry("Cucumber");
  await page.reload();
  await expect(page.locator(".entries")).toContainText("Cucumber salad");
  await pantry("Tomato");
  const login = page.getByText("Sign in", { exact: true });
  test.skip(!(await login.isVisible()), "Cloud config absent");
  await login.click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Email").fill("one@example.com");
  await form.getByLabel("Password").fill("fixture-password");
  account = true;
  await form.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Cloud · Saved")).toBeVisible();
  await expect(page.locator(".entries article")).toHaveCount(0);
  await pantry("Carrot");
  await page.getByText("Sign out").click();
  await expect(login).toBeVisible();
  account = false;
  await expect(page.locator(".entries")).toContainText("Cucumber salad");
  await expect(page.locator(".entries")).not.toContainText("Carrot");
  await pantry("Onion");
  expect(rows).toHaveLength(1);
  expect(calls).toEqual(["Cucumber", "Cucumber", "Tomato", "Carrot", "Onion"]);
});

test("guest imports, adjusts and completes a sheet then dictates a private reflection", async ({
  page,
}) => {
  await fakeMic(page);
  await page.route("**/api/voice/config", (r) => r.fulfill({ status: 403 }));
  await page.route("**/api/assist", (r) => {
    const headers = r.request().headers();
    expect(headers["x-saathset-guest"]).toBe("1");
    const mime = headers["content-type"] ?? "";
    if (mime === "application/pdf")
      return r.fulfill({
        json: {
          text: "",
          rows: [{ name: "Bodyweight squat", source: "Squat", sets: "2", reps: "6" }],
        },
      });
    if (mime.startsWith("audio/")) return r.fulfill({ json: { text: "Six squats" } });
    const input = r.request().postDataJSON();
    if (input.action === "alternative") {
      expect(input.choices).toContain("Glute bridge");
      return r.fulfill({ json: { name: "Glute bridge" } });
    }
    expect(input).toEqual({ action: "reflection", text: "Five squats" });
    return r.fulfill({ json: { question: "What felt steady?" } });
  });
  await page.goto("/#routine");
  await page.getByText("Import a trainer’s sheet").click();
  await page.getByLabel("Workout sheet").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  await page.getByText("Read sheet", { exact: true }).click();
  await page.getByLabel("Sets", { exact: true }).fill("1");
  await page.getByLabel("Reps per set").fill("5");
  await page.getByText("Start reviewed session").click();
  await expect(page.getByText("Train with camera")).toBeVisible();
  await page.getByText("Switch exercise").click();
  await page.getByText("Suggest a similar exercise").click();
  await expect(page.getByText(/Suggested · Glute bridge/)).toBeVisible();
  await page.getByText("Keep exercise").click();
  await page.getByLabel("Reps", { exact: true }).fill("5");
  await page.getByText("Save set 1").click();
  const finish = page.locator(".finish");
  await finish.getByText("Training journal").click();
  await finish.getByText("Dictate reflection").click();
  await expect(finish.getByText("Finish dictation")).toBeVisible();
  await page.waitForTimeout(550);
  await finish.getByText("Finish dictation").click();
  await expect(finish.getByLabel("Dictation draft")).toHaveValue("Six squats");
  await finish.getByLabel("Dictation draft").fill("Five squats");
  await finish.getByText("Add to reflection").click();
  await finish.getByText("Suggest a reflection question").click();
  await expect(finish.getByText("What felt steady?")).toBeVisible();
  await finish.getByText("Save reflection").click();
  await page.reload();
  await finish.getByText("Training journal").click();
  await expect(finish.getByRole("textbox", { name: "Reflection", exact: true })).toHaveValue(
    "Five squats",
  );
  await expect(finish.getByText("What felt steady?")).toHaveCount(0);
});

test("guest can translate and hear an unsent draft without family RPCs", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/rest/v1/**", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.route("**/api/assist", (r) => {
    const input = r.request().postDataJSON();
    expect(input.text).toBe("Well done!");
    if (input.action === "tone") return r.fulfill({ json: { tone: "warm" } });
    expect(input).toMatchObject({ action: "listen", lang: "hi-IN" });
    return r.fulfill({ json: { caption: "शाबाश", audio: silentClip() } });
  });
  await page.goto("/#family");
  await page.getByText("Draft encouragement").click();
  await page.getByLabel("English note").fill("Well done!");
  await page.getByText("Check tone").click();
  await expect(page.getByText("This sounds encouraging.")).toBeVisible();
  await page.getByLabel("Listen in").selectOption("hi-IN");
  await page.getByText("Prepare audio").click();
  await expect(page.getByText("शाबाश")).toHaveAttribute("lang", "hi-IN");
  await page.getByLabel("Draft playback").evaluate((el: HTMLAudioElement) => el.play());
  await page.getByLabel("English note").fill("Edited");
  await expect(page.getByText("शाबाश")).toHaveCount(0);
  await expect(page.getByText(/Send note|Create sharing code|Connect and share/)).toHaveCount(
    0,
  );
  expect(requests).toEqual([]);
});

test("guest coach preference survives reload and clearing guests leaves account notes intact", async ({
  page,
}) => {
  await page.goto("/#train");
  await expect(page.getByText(/Your progress is saved on this device/)).toBeVisible();
  const language = page.getByLabel("Coach language");
  await language.selectOption("ta-IN");
  await page.getByText("Log set 1").click();
  await page.reload();
  await expect(language).toHaveValue("ta-IN");
  await expect(page.getByText("Log set 2")).toBeVisible();
  await page.evaluate(() => {
    for (const owner of ["guest", "account"])
      localStorage.setItem(`saathset.reflection.v1.${owner}.2026-12-29`, owner);
  });
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete guest data").click();
  await expect(page.getByText("Log set 1")).toBeVisible();
  await expect(language).toHaveValue("en-IN");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.includes("reflection")),
    ),
  ).toEqual(["saathset.reflection.v1.account.2026-12-29"]);
});

test("no saved notice when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error("blocked");
    };
  });
  await page.goto("/#train");
  await expect(page.getByText("Log set 1")).toBeVisible();
  await expect(page.getByText(/Your progress is saved on this device/)).toHaveCount(0);
  await page.getByText("Log set 1").click();
  await expect(page.getByText("Temporary session.")).toBeVisible();
});

test("guest signing uses the restricted client path and closing a call releases the socket", async ({
  page,
}) => {
  await fakeMic(page);
  let ended = false;
  await page.route("**/api/voice/**", (r) => {
    expect(r.request().headers()["x-saathset-guest"]).toBe("1");
    expect(r.request().headers().authorization).toBeUndefined();
    if (r.request().url().endsWith("/config"))
      return r.fulfill({ json: { org_id: "org", workspace_id: "work", app_id: "app" } });
    expect(r.request().url()).toContain("/orgs/org/workspaces/work/apps/app/url");
    return r.fulfill({ json: { url: "wss://guest.invalid/session", reference_id: "guest" } });
  });
  await page.routeWebSocket("wss://guest.invalid/**", (socket) => {
    socket.onMessage((data) => {
      if (
        typeof data === "string" &&
        JSON.parse(data).type === "client.action.interaction_start"
      )
        socket.send(
          JSON.stringify({
            type: "server.action.interaction_connected",
            interaction_id: "guest",
          }),
        );
    });
    socket.onClose(() => {
      ended = true;
    });
  });
  await page.goto("/");
  await page.getByText("Training journal").click();
  await page.getByText(/Talk to coach/).click();
  await expect(page.getByText("Listening…", { exact: true })).toBeVisible();
  await page.getByText("End call", { exact: true }).click();
  await expect.poll(() => ended).toBe(true);
});

test("production handlers deny private and invalid guest requests without provider calls", async ({
  request,
  page,
}) => {
  const headers = { "X-SaathSet-Guest": "1" };
  const data = { action: "send", text: "not sent" };
  await page.goto("/");
  const status = await page.evaluate(
    async ({ headers, data }) =>
      (
        await fetch("/api/assist", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(data),
        })
      ).status,
    { headers, data },
  );
  test.skip(status === 503, "No server-side AI service configured");
  expect(status).toBe(400);
  expect((await request.post("/api/assist", { data })).status()).toBe(401);
  expect(
    (await request.post("/api/studio", { headers, data: { action: "access" } })).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/assist", {
        headers: { ...headers, origin: "https://other.invalid" },
        data,
      })
    ).status(),
  ).toBe(403);
});
