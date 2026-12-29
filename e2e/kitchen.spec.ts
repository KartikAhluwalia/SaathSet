import { expect, test } from "@playwright/test";
import { fakeMic } from "./audio";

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
test("voice meal survives reload and reviewed recipe needs separate sharing", async ({
  page,
}) => {
  let shared = false;
  const rows: { id: string; body: string; kind: string; created_at: string }[] = [];
  await fakeMic(page);
  await page.route("**/api/command", (r) => r.fulfill({ json: { transcript: "Rice" } }));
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
  await page.route("**/api/assist", (r) => {
    const input = r.request().postDataJSON();
    if (input.action === "meal") {
      expect(input.text).toBe("Rice and dal");
      return r.fulfill({
        json: {
          card: "Rice and dal\nOne bowl\nRough estimate · Protein 10 g · Carbs 30 g · Fat 5 g\nOptional side · Salad",
        },
      });
    }
    return r.fulfill({ json: { card: "Dahi\n1. Whisk" } });
  });
  await page.route("**/rest/v1/**", (r) => {
    const url = r.request().url();
    if (url.includes("rpc/family_action")) {
      connections++;
      if (connections === 1) return r.fulfill({ status: 503, json: { message: "offline" } });
      return r.fulfill({ json: { members: [{ id: "pair", name: "Maa" }] } });
    }
    if (url.includes("rpc/kitchen_share")) {
      const input = r.request().postDataJSON();
      shared = input.action_name === "share";
      const recipe = rows.find((row) => row.id === input.recipe_id && row.kind === "recipe");
      if (shared) expect(recipe?.body).toBe("Dahi · mint");
      return r.fulfill({ json: { mine: shared ? recipe?.body : null, theirs: null } });
    }
    if (url.includes("kitchen_entries")) {
      if (r.request().method() === "GET") return r.fulfill({ json: rows });
      const entry = {
        ...r.request().postDataJSON(),
        id: `entry${rows.length}`,
        created_at: new Date().toISOString(),
      };
      rows.push(entry);
      return r.fulfill({ json: entry });
    }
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
  await page.getByText("Add by voice").click();
  await expect(page.getByText("Transcribe", { exact: true })).toBeVisible();
  await page.waitForTimeout(350);
  await page.getByText("Transcribe", { exact: true }).click();
  const input = page.getByLabel("What did you eat?");
  await expect(input).toHaveValue("Rice");
  await input.fill("Rice and dal");
  await page.getByText("Estimate meal").click();
  await expect(page.locator(".preview")).toContainText("205 kcal");
  expect(rows).toHaveLength(0);
  await page.getByText("Save meal").click();
  await expect(page.locator(".entries")).toContainText("205 kcal");
  await page.reload();
  await expect(page.locator(".entries")).toContainText("205 kcal");
  await page.getByText("Family recipe", { exact: true }).click();
  await page.getByLabel("How do you make it?").fill("Whisk curd");
  await page.getByText("Format recipe").click();
  await page.getByLabel("Review draft").fill("");
  await expect(page.getByText("Save recipe")).toBeDisabled();
  await page.getByLabel("Review draft").fill("Dahi · mint");
  await page.getByText("Save recipe").click();
  await expect(page.getByText("Saved to your history.")).toBeVisible();
  await page.getByText("Recipes with Maa").click();
  await page.getByLabel("Choose a saved recipe").selectOption("entry1");
  expect(shared).toBe(false);
  await page.getByText("Share with Maa").click();
  await expect(page.getByText("Your shared copy")).toBeVisible();
  expect(shared).toBe(true);
  await page.getByText("Stop sharing").click();
  await expect(page.getByText("Sharing stopped.")).toBeVisible();
});

test("stale guest tabs preserve new entries and do not resurrect deleted meals", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto("/#meals");
    await expect(tab.getByText(/Save your first meal/)).toBeVisible();
  }
  for (const [tab, meal] of [
    [page, "Toast"],
    [other, "Rice"],
  ] as const) {
    await tab.getByLabel("What did you eat?").fill(meal);
    await tab.getByText("Save meal").click();
    await expect(tab.locator(".entries")).toContainText(meal);
  }
  await expect(other.locator(".entries article")).toHaveCount(2);
  other.once("dialog", (d) => d.accept());
  await other.locator("article").filter({ hasText: "Toast" }).getByText("Delete entry").click();
  await expect(other.locator(".entries article")).toHaveCount(1);
  await page.getByLabel("What did you eat?").fill("Dal");
  await page.getByText("Save meal").click();
  await page.reload();
  await expect(page.locator(".entries article")).toHaveCount(2);
  await expect(page.locator(".entries")).toContainText("Rice");
  await expect(page.locator(".entries")).not.toContainText("Toast");
});
