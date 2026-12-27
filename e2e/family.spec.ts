import { expect, test } from "@playwright/test";

test("family link is private by default and the shared timer survives reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Family" }).click();
  const timer = page.getByText("Open walk timer");
  await expect(timer).toHaveAttribute("href", /-10-x$/);
  await page.getByLabel("Include my weekly").check();
  await page.getByLabel("Duration").selectOption("15");
  await expect(timer).toHaveAttribute("href", /-15-0$/);
  await timer.click();
  await page.reload();
  await expect(page.getByText("Starts in")).toBeVisible();
  await expect(page.getByText(/partner shared 0/)).toBeVisible();
  await page.getByText("Plan another walk").click();
  await expect(timer).toHaveAttribute("href", /-10-x$/);
});
test("walk timer follows elapsed time and rejects malformed links", async ({ page }) => {
  await page.goto("/#family=broken");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("incomplete");
  await page.goto("/#family=" + (Date.now() - 30000) + "-5-x");
  await expect(page.getByText("Time left")).toBeVisible();
  await page.goto("/#family=" + (Date.now() - 310000) + "-5-x");
  await expect(page.getByText("Walk window ended")).toBeVisible();
});
