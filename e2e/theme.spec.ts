import { expect, test } from "@playwright/test";

test("theme follows the device until overridden and keeps workout state", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/");
  const picker = page.getByRole("combobox", { name: "Theme" });
  const root = page.locator("html");
  await expect(picker).toHaveValue("system");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.getByText("Start workout").click();
  await page.getByText("Log set 1").click();
  await picker.selectOption("dark");
  await expect(page.getByText("Log set 2")).toBeVisible();
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.reload();
  await expect(picker).toHaveValue("dark");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await expect(page.getByText("Log set 2")).toBeVisible();
  await picker.selectOption("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveCSS("color-scheme", "light");
  await picker.selectOption("system");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.reload();
  await expect(picker).toHaveValue("system");
});

test("saved theme is applied before hydration even when client bundles are delayed", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => localStorage.setItem("saathset.theme.v1", "dark"));
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("theme still changes if the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const picker = page.getByRole("combobox", { name: "Theme" });
  await picker.selectOption("dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.getByRole("link", { name: "Family", exact: true }).click();
  await expect(page.getByText("Plan a walk")).toBeVisible();
  await expect(picker).toHaveValue("dark");
});
