import { expect, test } from "@playwright/test";

test("review a routine, change movement mid-exercise and restore the original set", async ({
  page,
}) => {
  await page.route("**/api/routine", (r) =>
    r.fulfill({ json: { equipment: "Dumbbells", focus: "Push", minutes: 20 } }),
  );
  await page.goto("/");
  await page.getByText("Build a routine").click();
  await page.getByLabel("What works today?").fill("20 min push with dumbbells");
  await page.getByText("Use my request").click();
  await expect(page.getByText(/Check the selections/)).toBeVisible();
  await page.getByText("Begin routine").click();
  await page.getByLabel("Reps", { exact: true }).fill("8");
  await page.getByLabel(/Total kg/).fill("12.5");
  await page.getByText("Save set 1").click();
  await page.getByText("Skip rest").click();
  await page.getByText("Switch exercise").click();
  await page
    .getByRole("button", { name: /Push-up/i })
    .last()
    .click();
  await page.reload();
  await expect(page.getByText("8 reps · 12.5 kg")).toBeVisible();
  await expect(page.getByText("Save set 2")).toBeVisible();
  await expect(page.getByText(/1. Dumbbell floor press/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true,
  );
});
test("a short manual session marks today and undo reverses it", async ({ page }) => {
  await page.goto("/#routine");
  await page.getByLabel("Minutes", { exact: true }).fill("3");
  await page.getByText("Begin routine").click();
  await page.getByLabel("Reps", { exact: true }).fill("6");
  await page.getByText("Save set 1").click();
  await page.getByText("← Today").click();
  await expect(page.getByText("1 day trained")).toBeVisible();
  await page.getByText(/Review routine/).click();
  await page.getByText("Undo last set").click();
  await page.getByText("← Today").click();
  await expect(page.getByText("0 days trained")).toBeVisible();
});

test("invalid minutes explain how to enable the routine", async ({ page }) => {
  await page.goto("/#routine");
  const input = page.getByLabel("Minutes", { exact: true });
  await input.fill("0");
  await expect(page.getByText("Begin routine")).toBeDisabled();
  await expect(page.getByText(/Enter a whole number/)).toBeVisible();
  await input.fill("15");
  await expect(page.getByText("Begin routine")).toBeEnabled();
});

test("equipment-only machine request survives review until home is explicitly selected", async ({
  page,
}) => {
  await page.route("**/api/routine", (r) => r.fulfill({ json: { equipment: "Gym machines" } }));
  await page.goto("/#routine");
  await page.getByLabel("What works today?").fill("Use gym machines");
  await page.getByText("Use my request").click();
  await expect(page.getByText(/Check the selections/)).toBeVisible();
  const location = page.getByLabel("Location");
  const gear = page.getByLabel("Available equipment");
  await expect(location).toHaveValue("Gym");
  await expect(gear).toHaveValue("Gym machines");
  await location.selectOption("Home");
  await expect(gear).toHaveValue("Bodyweight");
});
