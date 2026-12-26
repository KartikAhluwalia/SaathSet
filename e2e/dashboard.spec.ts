import { expect, test } from "@playwright/test";

test("Today restores the profile, city and mixed sets and updates on undo", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "saathset.profile.v1",
      JSON.stringify({
        days: 4,
        minutes: 45,
        goal: "Build muscle",
        name: "Kartik",
        tone: "buddy",
        language: "hi-IN",
      }),
    ),
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Kartik/ })).toBeVisible();
  await page.getByLabel("Workout backdrop").selectOption("Delhi");
  await page.getByText("Start workout").click();
  await page.getByText("Log set 1").click();
  await page.getByText(/Bench busy\? Switch/).click();
  await page.getByText("Log set 2").click();
  const home = page.getByRole("link", { name: "Today" });
  await home.click();
  await page.reload();
  await expect(page.getByLabel("Workout backdrop")).toHaveValue("Delhi");
  await expect(page.getByText("0 / 4 days")).toBeVisible();
  await page.getByText("Resume workout").click();
  await expect(page.getByRole("listitem").first()).toContainText("bench");
  await page.getByText("Log set 3").click();
  await home.click();
  await expect(page.getByText("1 / 4 days")).toBeVisible();
  await page.getByText("Review session").click();
  await page.getByText("Undo last set").click();
  await home.click();
  await expect(page.getByText("0 / 4 days")).toBeVisible();
  await page.getByText("Resume workout").click();
  await page.getByText("Reset session").click();
  await page.getByText("Clear today’s sets").click();
  await page.reload();
  await expect(page.getByText("Log set 1")).toBeVisible();
});
test("check-in opens the existing planner without sending anything", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/**", (r) => {
    calls++;
    return r.abort();
  });
  await page.goto("/");
  await page.getByText("Check in before training").click();
  await expect(page.getByRole("textbox")).toBeVisible();
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByText("Start workout")).toBeVisible();
  expect(calls).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true,
  );
});
