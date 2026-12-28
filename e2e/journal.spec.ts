import { expect, type Page, test } from "@playwright/test";

async function fakeMic(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const output = context.createMediaStreamDestination();
      const input = context.createConstantSource();
      input.offset.value = 0;
      input.connect(output);
      input.start();
      return output.stream;
    };
  });
}

test("dictation stays editable and a failed call leaves the journal available", async ({
  page,
}) => {
  await fakeMic(page);
  let clips = 0;
  await page.route("**/api/assist", (r) => {
    clips++;
    return r.fulfill({ json: { text: "Eight squats." } });
  });
  await page.route("**/api/voice/config", (r) =>
    r.fulfill({ json: { org_id: "org", workspace_id: "work", app_id: "app" } }),
  );
  let calls = 0;
  await page.route("**/api/voice/orgs/org/workspaces/work/apps/app/url**", (r) => {
    calls++;
    expect(r.request().headers().authorization).toBe("Bearer mock");
    return r.fulfill({ status: 503, body: "offline" });
  });
  await page.route("**/auth/v1/**", (r) =>
    r.fulfill({
      json: {
        access_token: "mock",
        refresh_token: "test",
        expires_in: 3600,
        token_type: "bearer",
        user: { id: "tester", email: "tester@example.com" },
      },
    }),
  );
  await page.route("**/rest/v1/**", (r) => r.fulfill({ json: [] }));
  await page.goto("/");
  await expect(page.getByText("Start workout")).toBeVisible();
  const login = page.getByText("Sign in", { exact: true });
  test.skip(!(await login.isVisible()), "Cloud config absent");
  await login.click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Email").fill("tester@example.com");
  await form.getByLabel("Password").fill("test-only-password");
  await form.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Cloud · Saved")).toBeVisible();

  await page.getByText("Training journal").click();
  const mic = page.getByText("Dictate reflection");
  await mic.click();
  await page.getByText("Cancel dictation").click();
  expect(clips).toBe(0);
  await mic.click();
  await expect(page.getByText("Finish dictation")).toBeVisible();
  await page.waitForTimeout(600);
  await page.getByText("Finish dictation").click();
  const note = page.getByRole("textbox", { name: "Reflection", exact: true });
  await expect(page.getByLabel("Dictation draft")).toHaveValue("Eight squats.");
  await expect(note).toHaveValue("");
  await page.getByLabel("Dictation draft").fill("Seven squats.");
  await page.getByText("Add to reflection").click();
  await page.getByText("Save reflection").click();
  await page.getByText("Training journal").click();
  await page.getByText("Training journal").click();
  await expect(note).toHaveValue("Seven squats.");
  expect(clips).toBe(1);
  expect(calls).toBe(0);
  await page.getByText(/Talk to coach/).click();
  await expect(page.getByText(/Coach unavailable|Call ended/)).toBeVisible();
  expect(calls).toBe(1);
  await expect(note).toHaveValue("Seven squats.");
});
