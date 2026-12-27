import { expect, test } from "@playwright/test";

test("PDF import needs review and preserves different set targets", async ({ page }) => {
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
  let calls = 0;
  await page.route("**/api/assist", (r) => {
    calls++;
    return r.fulfill({
      json: {
        text: "",
        rows: [
          { source: "Squat", name: "", sets: "1", reps: "8" },
          { source: "Glute bridge", name: "Glute bridge", sets: "2", reps: "10" },
        ],
      },
    });
  });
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
  await page.getByText("Build a routine").click();
  await page.getByText("Import a trainer’s sheet").click();
  await page.getByLabel("Workout sheet").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  });
  expect(calls).toBe(0);
  await page.getByText("Read sheet", { exact: true }).click();
  const start = page.getByText("Start reviewed session");
  await expect(start).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Exercise 1", exact: true })
    .selectOption("Bodyweight squat");
  await start.click();
  await expect(page.getByText("Sheet target · 8 reps")).toBeVisible();
  await page.getByLabel("Reps", { exact: true }).fill("7");
  await page.getByText("Save set 1").click();
  await expect(page.getByText("Sheet target · 10 reps")).toBeVisible();
  await expect(page.getByText(/Exercise 2 of 2 · Set 1 of 2/)).toBeVisible();
});
