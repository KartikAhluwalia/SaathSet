import { expect, test } from "@playwright/test";

test("a guest and two accounts keep separate logs across reload and sign-out", async ({
  page,
}) => {
  const rows = new Map<string, Record<string, unknown>>();
  let fail = true;
  await page.route("**/auth/v1/**", (route) => {
    const req = route.request();
    if (req.url().includes("/logout")) return route.fulfill({ status: 204 });
    const email = req.postDataJSON().email;
    return route.fulfill({
      json: {
        access_token: "mock",
        refresh_token: "test",
        expires_in: 3600,
        token_type: "bearer",
        user: { id: email.split("@")[0], email },
      },
    });
  });
  await page.route("**/rest/v1/**", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const table = url.pathname.split("/").at(-1);
    const id = url.searchParams.get("user_id")?.slice(3) ?? req.postDataJSON()?.user_id;
    const key = `${table}:${id}`;
    if (req.method() === "GET")
      return route.fulfill({ json: rows.has(key) ? [rows.get(key)] : [] });
    if (table === "workout_sessions" && fail) {
      fail = false;
      return route.fulfill({ status: 403, json: { message: "test failure" } });
    }
    if (req.method() === "DELETE") rows.delete(key);
    else rows.set(key, { ...rows.get(key), ...req.postDataJSON() });
    return route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await expect(page.getByText("Start workout")).toBeVisible();
  test.skip(
    !(await page.getByText("Sign in", { exact: true }).isVisible()),
    "Cloud config absent",
  );
  const login = async (name: string) => {
    await page.getByText("Sign in", { exact: true }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Email").fill(`${name}@example.com`);
    await form.getByLabel("Password").fill("test-only-password");
    await form.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Cloud · Saved")).toBeVisible();
  };
  await page.getByLabel("Workout backdrop").selectOption("Delhi");
  await page.getByText(/Set up my profile/).click();
  await page.getByLabel(/First name/).fill("GuestName");
  await page.getByRole("combobox", { name: "Goal" }).selectOption("Build muscle");
  await page.getByLabel("Days per week").fill("3");
  await page.getByLabel("Minutes per session").fill("30");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /GuestName/ })).toBeVisible();
  await login("one");
  await page.getByRole("button", { name: "Toggle light and dark theme" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByLabel("Workout backdrop")).toHaveValue("Bengaluru");
  await page.getByText(/Set up my profile/).click();
  await expect(page.getByRole("button", { name: "Save profile", exact: true })).toHaveCSS(
    "color",
    "rgb(37, 22, 15)",
  );
  await expect(page.getByLabel(/First name/)).toHaveValue("");
  await page.getByText("Review guest profile for import").click();
  await expect(page.getByLabel(/First name/)).toHaveValue("GuestName");
  expect(rows.size).toBe(0);
  await page.getByLabel(/First name/).fill("Asha");
  await page.getByRole("combobox", { name: "Goal" }).selectOption("Stay active");
  await page.getByLabel("Days per week").fill("4");
  await page.getByLabel("Minutes per session").fill("20");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await page.getByText("Start workout").click();
  await page.getByText("Log set 1").click();
  await page.getByText("Retry save").click();
  await expect(page.getByText("Cloud · Saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Log set 2")).toBeVisible();
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("heading", { name: /Asha/ })).toBeVisible();
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Workout backdrop")).toHaveValue("Delhi");
  await expect(page.getByLabel("Theme", { exact: true })).toHaveValue("dark");
  await expect(page.getByRole("heading", { name: /GuestName/ })).toBeVisible();
  await login("two");
  await expect(page.getByText("Start workout")).toBeVisible();
  await expect(page.getByText(/Set up my profile/)).toBeVisible();
  expect(rows.size).toBe(2);
});
