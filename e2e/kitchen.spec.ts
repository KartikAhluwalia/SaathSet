import { expect, test } from "@playwright/test";

test("guest meal persists, then can be removed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Meals" }).click();
  await page.getByLabel("What did you eat?").fill("Rajma and rice");
  await page.getByText("Save meal").click();
  await expect(page.getByText("Rajma and rice", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Rajma and rice", { exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete entry").click();
  await expect(page.getByText("Delete entry")).toHaveCount(0);
});
test("signed-in recipe needs review and separate sharing", async ({ page }) => {
  let shared = false;
  let connections = 0;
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
  await page.route("**/api/assist", (r) => r.fulfill({ json: { card: "Dahi\n1. Whisk" } }));
  await page.route("**/rest/v1/**", (r) => {
    const url = r.request().url();
    if (url.includes("rpc/family_action")) {
      connections++;
      if (connections === 1) return r.fulfill({ status: 503, json: { message: "offline" } });
      return r.fulfill({ json: { members: [{ id: "pair", name: "Maa" }] } });
    }
    if (url.includes("rpc/kitchen_share")) {
      shared = r.request().postDataJSON().action_name === "share";
      return r.fulfill({ json: { mine: shared ? "Dahi · mint" : null, theirs: null } });
    }
    if (url.includes("kitchen_entries") && r.request().method() === "POST")
      return r.fulfill({
        json: {
          ...r.request().postDataJSON(),
          id: "entry",
          created_at: new Date().toISOString(),
        },
      });
    return r.fulfill({ json: [] });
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
  await expect(page.getByLabel("Welcome to SaathSet")).toHaveCount(0);
  await page.getByRole("link", { name: "Meals" }).click();
  await expect(page.getByText("Connect a family member")).toHaveCount(0);
  await page.getByText("Retry connections").click();
  await expect(page.getByText("Recipes with Maa")).toBeVisible();
  expect(connections).toBe(2);
  await page.getByText("Family recipe", { exact: true }).click();
  await page.getByLabel("How do you make it?").fill("Whisk curd");
  await page.getByText("Format recipe").click();
  await page.getByLabel("Review draft").fill("Dahi · mint");
  await page.getByText("Save recipe").click();
  await expect(page.getByText("Saved to your history.")).toBeVisible();
  await page.getByText("Recipes with Maa").click();
  await page.getByLabel("Choose a saved recipe").selectOption("entry");
  expect(shared).toBe(false);
  await page.getByText("Share with Maa").click();
  await expect(page.getByText("Your shared copy")).toBeVisible();
  expect(shared).toBe(true);
  await page.getByText("Stop sharing").click();
  await expect(page.getByText("Sharing stopped.")).toBeVisible();
});
