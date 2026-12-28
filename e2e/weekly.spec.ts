import { expect, test } from "@playwright/test";

test("guest exports weekly card locally and can view last week", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/studio", (r) => {
    requests++;
    return r.abort();
  });
  await page.addInitScript(() => {
    const d = new Date();
    const key = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
    localStorage.setItem(
      "saathset.training.v1",
      JSON.stringify({ [key]: { active: "floor", completed: ["bench", "floor", "floor"] } }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Weekly recap" }).click();
  const dialog = page.getByRole("dialog", { name: "Weekly recap" });
  await expect(dialog.locator("canvas")).toHaveAttribute(
    "aria-label",
    /sets logged: 3, days done: 1, moves: 2/,
  );
  const download = page.waitForEvent("download");
  await dialog.getByText("Download PNG").click();
  expect((await download).suggestedFilename()).toMatch(/SaathSet-.*\.png/);
  await dialog.getByLabel("Report week").selectOption("last");
  await expect(dialog.getByText(/No sets logged/)).toBeVisible();
  await dialog.getByText("Close").click();
  expect(requests).toBe(0);
});

test("owner requests a single dub and reopens the result", async ({ page }) => {
  let dubs = 0;
  await page.route("**/api/studio", (r) => {
    const input = r.request().postDataJSON();
    if (input.action === "access") return r.fulfill({ json: { enabled: true } });
    if (input.action === "check")
      return r.fulfill({ json: { url: "https://example.org/audio" } });
    expect(input).toEqual({ action: "dub", sets: 3, days: 1, lang: "kn-IN" });
    dubs++;
    return r.fulfill({ json: { id: "example", ticket: "test" } });
  });
  await page.route("https://example.org/audio", (r) => r.abort());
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
  const date = await page.evaluate(() => new Date().toLocaleDateString("sv-SE"));
  await page.route("**/rest/v1/**", (r) =>
    r.fulfill({
      json: r.request().url().includes("workout_sessions")
        ? [{ workout_date: date, active: "bench", completed: ["bench", "bench", "bench"] }]
        : [],
    }),
  );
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
  const open = page.getByRole("button", { name: "Weekly recap" });
  await open.click();
  const lang = page.getByLabel("Dub language");
  await lang.selectOption("kn-IN");
  expect(dubs).toBe(0);
  await page.getByText("Create paid dub").click();
  await expect(page.getByText("Open audio")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await open.click();
  await lang.selectOption("kn-IN");
  await expect(page.getByText("Open audio")).toBeVisible();
  expect(dubs).toBe(1);
});
