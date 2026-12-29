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

test("one click reveals each city at night and rapid reversals keep the last choice", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.goto("/");
  const root = page.locator("html");
  const toggle = page.getByRole("button", { name: "Toggle light and dark theme" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await toggle.press("Enter");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".skyline .sun")).toBeHidden();
  await expect(page.locator(".skyline .night").first()).toBeVisible();
  await expect(root).not.toHaveAttribute("data-reveal", "");
  await page.getByLabel("Workout backdrop").selectOption("Delhi");
  await expect(page.locator(".skyline .night").first()).toBeVisible();
  await toggle.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".skyline .sun")).toBeVisible();
  await toggle.evaluate((el) => {
    if (el instanceof HTMLButtonElement) {
      el.click();
      el.click();
      el.click();
    }
  });
  await expect(root).not.toHaveAttribute("data-reveal", "");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.getByLabel("Workout backdrop")).toHaveValue("Delhi");
  expect(errors).toEqual([]);
});

test("theme toggle keeps meal drafts with the CSS fallback", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(document, "startViewTransition", { value: undefined }),
  );
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/#meals");
  const draft = page.getByLabel("What did you eat?");
  await draft.fill("Rajma and rice");
  await page.getByRole("button", { name: "Toggle light and dark theme" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(draft).toHaveValue("Rajma and rice");
});
