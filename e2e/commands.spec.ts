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
test("record, switch and undo without sending anything on cancel", async ({ page }) => {
  await fakeMic(page);
  const replies = ["The bench is busy.", "Set done.", "Undo last set."];
  let calls = 0;
  await page.route("**/api/command", (route) =>
    route.fulfill({ json: { transcript: replies[calls++] } }),
  );
  await page.goto("/");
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
  await expect(page.getByRole("listitem").first()).toContainText("bench press");
});

test("denying microphone access leaves the workout usable", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new Error("Denied");
    };
  });
  await page.goto("/");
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
    await page.goto("/");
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
