import { expect, test } from "@playwright/test";

test("the user controls when to shorten a workout and retains the bench set", async ({
  page,
}) => {
  await page.route("**/api/plan", (r) =>
    r.fulfill({ json: { minutes: 15, energy: "low", equipment: "floor" } }),
  );
  await page.goto("/#train");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Log set 1");
  for (const choice of ["Keep current plan", "Apply plan"]) {
    await click("Adjust plan");
    await page.getByRole("textbox").fill("15 minutes, bench busy, I'm tired");
    await click("Preview plan");
    await expect(page.getByText(/1 more set/)).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await click(choice);
  }
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await click("Log set 2");
  await expect(page.getByRole("heading", { name: "Session complete" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([/bench press/, /floor press/]);
  await click("Undo last set");
  await expect(page.getByRole("button", { name: "Log set 2" })).toBeEnabled();
});
test("a failed check-in leaves the original workout usable", async ({ page }) => {
  await page.route("**/api/plan", (r) => r.fulfill({ status: 502 }));
  await page.goto("/#train");
  await page.getByText("Adjust plan").click();
  await page.getByRole("textbox").fill("short workout");
  await page.getByText("Preview plan").click();
  await expect(page.getByText(/Planner unavailable/)).toBeVisible();
  await page.getByText("Log set 1").click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(3);
});

test("feeling low prompts a choice without spending credits or silently shortening the workout", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/plan", (route) => {
    calls++;
    return route.fulfill({ status: 422 });
  });
  await page.goto("/#train");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Log set 1");
  await click("Adjust plan");
  await page.getByRole("textbox").fill("I have come this evening feeling very low.");
  await click("Preview plan");
  await expect(page.getByText(/sorry you’re feeling low/)).toBeVisible();
  await click("Preview one set");
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await click("Apply plan");
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Log set 2" })).toBeEnabled();
  expect(calls).toBe(0);
});
test("a mood clarification can be declined and edits retain time and equipment details", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/plan", (route) =>
    route.fulfill({
      json:
        ++calls === 1
          ? { clarify: "mood" }
          : { minutes: 10, energy: "unknown", equipment: "floor" },
    }),
  );
  await page.goto("/#train");
  await page.getByText("Adjust plan").click();
  await page.getByRole("textbox").fill("Mann udaas hai");
  await page.getByText("Preview plan").click();
  await expect(page.getByText("Preview one set")).toBeVisible();
  await page.getByRole("textbox").fill("I feel low, bench busy, 10 minutes");
  await page.getByText("Preview plan").click();
  await expect(page.getByText(/2 more sets/)).toBeVisible();
  await page.getByText("Keep current plan").click();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  expect(calls).toBe(2);
});
