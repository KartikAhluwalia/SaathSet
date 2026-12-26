import { expect, test } from "@playwright/test";

test("record, switch and undo without sending anything on cancel", async ({ page }) => {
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
