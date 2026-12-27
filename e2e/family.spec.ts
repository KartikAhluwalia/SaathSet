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

test("signed-in family sharing is explicit and revocable", async ({ page }) => {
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
  await page.route("**/rest/v1/**", (r) => {
    if (!r.request().url().includes("rpc/family_action")) return r.fulfill({ json: [] });
    const { op, token } = r.request().postDataJSON();
    return r.fulfill({
      json: {
        code: op === "invite" ? "abc" : null,
        members:
          op === "join" && token === "xyz"
            ? [{ id: "p", name: "Maa", days: 2, target: 3, goal: "Stay active" }]
            : [],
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
  await page.getByRole("link", { name: "Family" }).click();
  await page.getByText("Connect a family member").click();
  await page.getByText("Create sharing code").click();
  await expect(page.getByLabel("Your invite code")).toHaveValue("abc");
  await page.getByLabel("Have a code?").fill("xyz");
  await page.getByText("Connect and share my progress").click();
  await expect(page.getByText("Stay active · 2 / 3 days")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Disconnect", { exact: true }).click();
  await expect(page.getByText("Disconnect", { exact: true })).toHaveCount(0);
});
