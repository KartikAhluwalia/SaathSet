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

test("guest intro links and local recap persist separately from training", async ({ page }) => {
  await page.goto("/");
  const intro = page.getByLabel("Welcome to SaathSet");
  await expect(intro.getByText("voice coach")).toHaveAttribute("href", "#train");
  await expect(intro.getByText("count reps on camera")).toHaveAttribute("href", "#form");
  await expect(intro.getByText("walk with family")).toHaveAttribute("href", "#family");
  await page.getByLabel("Dismiss introduction").click();
  const log = page.getByText("Quick log · Voice or text");
  await log.click();
  await page
    .getByLabel("Workout recap")
    .fill("Aaj maine 3 sets squats kiye, 10 push-ups aur 15 minute walk ki.");
  await page.getByText("Review exercises").click();
  await expect(page.getByLabel("Exercise 3", { exact: true })).toHaveValue("15 minute walk");
  await page.getByLabel("Remove exercise 2").click();
  await page.getByLabel("Exercise 1", { exact: true }).fill("4 sets of squats");
  await page.getByText("Save 2 exercises").click();
  await page.reload();
  await expect(intro).toHaveCount(0);
  await expect(page.getByText("Start workout")).toBeVisible();
  await log.click();
  await expect(page.getByText("4 sets of squats", { exact: true })).toBeVisible();
  await expect(page.getByText("15 minute walk", { exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Delete 15 minute walk").click();
  await expect(page.getByText("Logged · 1")).toBeVisible();
  await page.getByLabel("Workout date").fill("2020-01-01");
  await expect(page.getByText("4 sets of squats", { exact: true })).toHaveCount(0);
});
test("voice recap supports cancel and review before saving", async ({ page }) => {
  await fakeMic(page);
  let calls = 0;
  await page.route("**/api/command", (r) => {
    calls++;
    return r.fulfill({
      json: { transcript: "I did 3 sets of squats, 10 push-ups and a 15 minute walk." },
    });
  });
  await page.goto("/");
  await page.getByText("Quick log · Voice or text").click();
  await page.getByText("Speak your workout").click();
  await page.getByText("Cancel recording").click();
  await page.getByText("Speak your workout").click();
  await expect(page.getByText("Finish recording")).toBeVisible();
  await page.waitForTimeout(600);
  await page.getByText("Finish recording").click();
  await expect(page.getByLabel("Exercise 2", { exact: true })).toHaveValue("10 push-ups");
  await expect(page.getByText("Logged · 3")).toHaveCount(0);
  expect(calls).toBe(1);
  await page.getByText("Save 3 exercises").click();
  await expect(page.getByText("Logged · 3")).toBeVisible();
});
