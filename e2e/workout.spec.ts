import { expect, test } from "@playwright/test";

test("switch after one set, finish, then correct the last set", async ({ page }) => {
  await page.goto("/#train");
  const button = (name: string) => page.getByRole("button", { name });
  const rows = page.getByRole("listitem");

  await expect(button("Undo last set")).toBeDisabled();
  await button("Log set 1").click();
  await button("Bench busy? Switch to floor").click();
  await expect(page.getByRole("heading", { name: "Dumbbell floor press" })).toBeVisible();
  await button("Log set 2").click();
  await button("Log set 3").click();
  await expect(button("Complete")).toBeDisabled();
  await expect(rows).toHaveText([/bench press/, /floor press/, /floor press/]);

  await button("Undo last set").click();
  await button("Switch back to bench").click();
  await button("Log set 3").click();
  await expect(rows).toHaveText([/bench press/, /floor press/, /bench press/]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});

test("the log distinguishes completed, current and pending sets", async ({ page }) => {
  await page.goto("/#train");
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveText([/bench press.*Up next/, /Pending/, /Pending/]);
  await page.getByRole("button", { name: "Log set 1" }).click();
  await page.getByRole("button", { name: "Bench busy? Switch to floor" }).click();
  await expect(rows).toHaveText([/bench press/, /floor press.*Up next/, /Pending/]);
  await expect(rows.first().getByLabel("Logged")).toBeVisible();
  await expect(page.getByRole("button", { name: "Log set 2" })).toBeInViewport();
});

test("sunrise follows logged sets even after changing city or exercise", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#train");
  const scene = page.getByLabel("Workout backdrop");
  const train = page.locator(".train");
  const position = () => train.evaluate((el) => getComputedStyle(el).transform);
  const start = await position();
  await page.getByRole("button", { name: "Log set 1" }).click();
  await expect.poll(position).not.toBe(start);
  const afterOne = await position();
  await page.getByRole("button", { name: "Bench busy? Switch to floor" }).click();
  await scene.selectOption({ label: "Delhi" });
  await expect.poll(position).toBe(afterOne);
  await expect(train).toHaveCSS("transition-duration", "0s");
  await scene.selectOption({ label: "Text only" });
  await expect(train).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Log set 2" })).toBeVisible();
  await scene.selectOption({ label: "Bengaluru" });
  await page.getByRole("button", { name: "Undo last set" }).click();
  await expect.poll(position).toBe(start);
});
