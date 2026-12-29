import { expect, test } from "@playwright/test";

import { fakeMic } from "./audio";

test("record, switch and undo without sending anything on cancel", async ({ page }) => {
  await fakeMic(page);
  const replies = ["The bench is busy.", "Set done.", "Undo last set."];
  let calls = 0;
  await page.route("**/api/command", (route) =>
    route.fulfill({ json: { transcript: replies[calls++] } }),
  );
  await page.goto("/#train");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Log set 1");
  await click("Voice command");
  await click("Cancel");
  expect(calls).toBe(0);
  for (const next of ["Switch back to bench", "Log set 3", "Log set 2"]) {
    await click("Voice command");
    await expect(page.getByText("Send now")).toBeVisible();
    await page.waitForTimeout(350);
    await click("Send now");
    await expect(page.getByRole("button", { name: next })).toBeVisible();
  }
  expect(calls).toBe(3);
  await page.reload();
  await expect(page.getByText("Log set 2")).toBeVisible();
  await expect(page.getByText("Switch back to bench")).toBeVisible();
  await expect(page.getByRole("listitem").first()).toContainText("bench press");
});

test("denying microphone access leaves the workout usable", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new Error("Denied");
    };
  });
  await page.goto("/#train");
  await page.getByRole("button", { name: "Voice command" }).click();
  await expect(page.getByText(/Mic unavailable/)).toBeVisible();
  await page.getByRole("button", { name: "Log set 1" }).click();
  await expect(page.getByRole("button", { name: "Log set 2" })).toBeVisible();
});

for (const apply of [false, true]) {
  test(`set complete works after a tiredness check-in with plan ${apply ? "applied" : "still open"}`, async ({
    page,
  }) => {
    await fakeMic(page);
    const replies = ["I am feeling tired.", apply ? "The set is complete." : "Set complete."];
    await page.route("**/api/command", (r) =>
      r.fulfill({ json: { transcript: replies.shift() } }),
    );
    await page.route("**/api/plan", (r) =>
      r.fulfill({ json: { minutes: null, energy: "low", equipment: "keep" } }),
    );
    await page.goto("/#train");
    const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
    async function say() {
      await tap("Voice command");
      await expect(page.getByText("Send now")).toBeVisible();
      await page.waitForTimeout(350);
      await tap("Send now");
    }
    await say();
    await expect(page.getByRole("textbox")).toHaveValue("I am feeling tired.");
    await tap("Preview plan");
    await expect(page.getByText("Apply plan")).toBeVisible();
    if (apply) await tap("Apply plan");
    await say();
    await expect(page.getByLabel("Logged")).toHaveCount(1);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByRole("listitem")).toHaveCount(apply ? 1 : 3);
    if (apply)
      await expect(page.getByRole("heading", { name: "Session complete" })).toBeVisible();
    await tap("Undo last set");
    await expect(page.getByLabel("Logged")).toHaveCount(0);
  });
}

test("profile speech is reviewed separately from workout commands", async ({ page }) => {
  await fakeMic(page);
  await page.route("**/api/command", (r) =>
    r.fulfill({ json: { transcript: "Set done. I train four days a week." } }),
  );
  await page.route("**/api/profile", (r) =>
    r.fulfill({ json: { days: 4, minutes: 45, language: "hi-IN", goal: "Build muscle" } }),
  );
  await page.goto("/#train");
  const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await tap("Log set 1");
  await page.getByText("Set up my profile", { exact: false }).click();
  await tap("Record intro");
  await expect(page.getByText("Send now")).toBeVisible();
  await page.waitForTimeout(350);
  await tap("Send now");
  await expect(page.getByLabel("Introduction")).toHaveValue(/Set done/);
  await tap("Autofill");
  await expect(page.getByLabel("Days per week")).toHaveValue("4");
  await page.getByLabel("Days per week").fill("3");
  await tap("Save profile");
  await expect(page.getByLabel("Logged")).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(/3× a week/)).toBeVisible();
  await expect(page.getByLabel("Coach language")).toHaveValue("hi-IN");
  await page.getByText(/Edit profile/).click();
  await tap("Remove profile");
  await tap("Confirm removal");
  await page.reload();
  await expect(page.getByText(/Set up my profile/)).toBeVisible();
});
test("manual setup and cancel work without Sarvam", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/**", (r) => {
    calls++;
    return r.abort();
  });
  await page.goto("/#train");
  const open = page.getByText(/Set up my profile/);
  await open.click();
  await page.getByLabel("First name").fill("Test");
  await page.keyboard.press("Escape");
  await open.click();
  await expect(page.getByLabel("First name")).toHaveValue("");
  await page.getByRole("combobox", { name: "Goal" }).selectOption({ label: "Stay active" });
  await page.getByLabel("Days per week").fill("2");
  await page.getByLabel("Minutes per session").fill("15");
  const picker = page.getByRole("combobox", { name: "Language", exact: true });
  await expect(picker.locator("option")).toHaveCount(11);
  await picker.selectOption("ta-IN");
  await page.getByText("Save profile").click();
  await expect(page.getByText(/Stay active · 2×/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Coach language")).toHaveValue("ta-IN");
  expect(calls).toBe(0);
});

for (const status of [200, 422, 503]) {
  test(`guided profile keeps existing details after autofill ${status}`, async ({ page }) => {
    let calls = 0;
    await page.route("**/api/profile", (r) => {
      calls++;
      return r.fulfill({ status, json: status === 200 ? { name: "Asha", minutes: 45 } : {} });
    });
    await page.goto("/#train");
    await page.getByText(/Set up my profile/).click();
    await page.getByLabel("Minutes per session").fill("20");
    await page.getByLabel("Introduction").fill("I don't work out much");
    const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await tap("Autofill");
    await tap("Stay active");
    await tap("3");
    await expect(page.getByLabel("Minutes per session")).toHaveValue("20");
    await tap("Save profile");
    await expect(page.getByText(/Stay active · 3×/)).toBeVisible();
    expect(calls).toBe(1);
  });
}

test("silence and network failures preserve typed workout preferences", async ({ page }) => {
  await fakeMic(page);
  let calls = 0;
  await page.route("**/api/command", (route) =>
    calls++ === 0 ? route.fulfill({ json: { transcript: "  " } }) : route.abort(),
  );
  await page.goto("/#routine");
  const note = page.getByLabel("What works today?");
  await note.fill("Legs at home");
  for (const pattern of [/No words detected/, /Couldn’t hear that/]) {
    await page.getByText("Speak preferences").click();
    await expect(note).toBeDisabled();
    await page.waitForTimeout(350);
    await page.getByText("Transcribe", { exact: true }).click();
    await expect(page.getByText(pattern)).toBeVisible();
    await expect(note).toHaveValue("Legs at home");
    await expect(note).toBeEnabled();
  }
  expect(calls).toBe(2);
});

test("starting a coach cue cancels an unfinished command without uploading it", async ({
  page,
}) => {
  await fakeMic(page);
  let uploads = 0;
  await page.route("**/api/command", (route) => {
    uploads++;
    return route.abort();
  });
  await page.route("**/api/coach?*", (route) => route.fulfill({ status: 503 }));
  await page.goto("/#train");
  await page.getByText("Voice command", { exact: true }).click();
  await expect(page.getByText("Send now")).toBeVisible();
  await page.getByText("Start coach", { exact: true }).click();
  await expect(page.getByText(/Recording cancelled/)).toBeVisible();
  await expect(page.getByText("Voice command", { exact: true })).toBeVisible();
  await expect(page.getByText(/Voice needs a Sarvam key/)).toBeVisible();
  expect(uploads).toBe(0);
});

test("spoken constraints replace an open check-in and require preview and apply", async ({
  page,
}) => {
  await fakeMic(page);
  const hinglish = "Aaj thak gaya hoon, bench busy hai.";
  const hindi = "मेरे पास दस मिनट हैं।";
  const replies = [
    hinglish,
    hinglish,
    hindi,
    "Set done, but I only have five minutes left.",
    "Hello there",
  ];
  const plans: string[] = [];
  await page.route("**/api/command", (route) =>
    route.fulfill({ json: { transcript: replies.shift() } }),
  );
  await page.route("**/api/plan", (route) => {
    plans.push(route.request().postDataJSON().text);
    return route.fulfill({ json: { minutes: 10, energy: "usual", equipment: "floor" } });
  });
  await page.goto("/");
  await page.getByText("Check in before training").click();
  const field = page.getByLabel("How’s today looking?");
  const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
  async function speak() {
    await tap("Voice command");
    await expect(page.getByText("Send now")).toBeVisible();
    await page.waitForTimeout(350);
    await tap("Send now");
    await expect(page.getByText("Voice command", { exact: true })).toBeVisible();
  }
  await expect(field).toHaveValue("");
  await speak();
  await expect(field).toHaveValue(hinglish);
  await expect(field).toBeInViewport();
  await expect(
    page.getByText("Check-in captured. Preview your adapted workout below.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/No set logged/)).toHaveCount(0);
  expect(plans).toEqual([]);
  await field.fill("I have ten minutes and no bench.");
  await tap("Preview plan");
  await expect(page.getByText("Apply plan")).toBeVisible();
  expect(plans).toEqual(["I have ten minutes and no bench."]);
  await speak();
  await expect(field).toHaveValue(hinglish);
  await expect(page.getByText("Apply plan")).toHaveCount(0);
  await speak();
  await expect(field).toHaveValue(hindi);
  await speak();
  await expect(field).toHaveValue("Set done, but I only have five minutes left.");
  await speak();
  await expect(field).toHaveValue("Set done, but I only have five minutes left.");
  expect(plans).toHaveLength(1);
  await expect(page.getByLabel("Logged")).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Dumbbell bench press" })).toBeVisible();
  await tap("Preview plan");
  await tap("Apply plan");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dumbbell floor press" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByLabel("Logged")).toHaveCount(0);
});

test("long dictated preferences remain editable before the 300-character request limit", async ({
  page,
}) => {
  await fakeMic(page);
  const transcript = `Gym machines ${"today ".repeat(50).trim()}`;
  await page.route("**/api/command", (r) => r.fulfill({ json: { transcript } }));
  await page.goto("/#routine");
  await page.getByText("Speak preferences").click();
  await expect(page.getByText("Transcribe", { exact: true })).toBeVisible();
  await page.waitForTimeout(350);
  await page.getByText("Transcribe", { exact: true }).click();
  const note = page.getByLabel("What works today?");
  await expect(note).toHaveValue(transcript);
  await expect(page.getByText(/Shorten your request/)).toBeVisible();
  await expect(page.getByText("Use my request")).toBeDisabled();
  await note.fill("Gym machines today");
  await expect(page.getByText("Use my request")).toBeEnabled();
});
