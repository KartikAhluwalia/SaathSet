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
  let saved: { routine: { entries: unknown[] } } | undefined;
  await page.route("**/rest/v1/**", (r) => {
    if (!r.request().url().includes("workout_sessions")) return r.fulfill({ json: [] });
    if (r.request().method() === "POST") {
      saved = r.request().postDataJSON();
      return r.fulfill({ status: 204 });
    }
    return r.fulfill({ json: saved ? [saved] : [] });
  });
  let calls = 0;
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/assist", async (r) => {
    await gate;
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
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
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
  const preview = page.locator(".sheet-preview");
  await expect(preview.getByRole("link")).toHaveAttribute("href", /^blob:/);
  await expect(preview).toHaveAttribute("aria-busy", "false");
  expect(calls).toBe(0);
  await page.getByText("Read sheet", { exact: true }).click();
  await expect(preview).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText("Reading your workout sheet…")).toBeVisible();
  release();
  await expect(preview).toHaveAttribute("aria-busy", "false");
  const start = page.getByText("Start reviewed session");
  await expect(start).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Exercise 1", exact: true })
    .selectOption("Bodyweight squat");
  await start.click();
  await expect(page.getByText("Sheet target · 8 reps")).toBeVisible();
  await page.getByText("Train with camera").click();
  await expect(page.getByText(/Camera permission denied/)).toBeVisible();
  await expect(page.getByText("Save set 1")).toBeVisible();
  await page.getByLabel("Reps", { exact: true }).fill("7");
  await page.getByText("Save set 1").click();
  await expect(page.getByText("Sheet target · 10 reps")).toBeVisible();
  await expect(page.getByText("Train with camera")).toHaveCount(0);
  await expect(page.getByText("Skip rest")).toBeVisible();
  await expect(page.getByText(/Exercise 2 of 2 · Set 1 of 2/)).toBeVisible();
  for (const set of [2, 3]) {
    await page.getByText("Skip rest").click();
    await page.getByLabel("Reps", { exact: true }).fill("10");
    await page.getByText(`Save set ${set}`).click();
  }
  await expect.poll(() => saved?.routine.entries.length).toBe(3);
  await page.reload();
  await expect(page.locator(".finish-stats strong")).toHaveText(["2", "3", "27"]);
  await page.getByText("← Today").click();
  await expect(page.getByText("1 day trained")).toBeVisible();
});
