import { expect, test } from "@playwright/test";
import { silentClip } from "./audio";

test("family link is private by default and the shared timer survives reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Family", exact: true }).click();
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
  let mine = "";
  await page.route("**/api/assist", (route) => {
    const input = route.request().postDataJSON();
    if (input.action === "listen") {
      expect(input).toMatchObject({ text: "Hi!", lang: "ta-IN" });
      return route.fulfill({ json: { audio: silentClip(), caption: "வணக்கம்" } });
    }
    return route.fulfill({ json: { tone: "pressure", text: "Want to walk together?" } });
  });
  await page.route("**/rest/v1/**", (r) => {
    if (r.request().url().includes("rpc/family_note")) {
      mine = r.request().postDataJSON().message ?? mine;
      return r.fulfill({ json: { mine, theirs: "Hi!" } });
    }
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
  await page.getByRole("link", { name: "Family", exact: true }).click();
  await page.getByText("Connect a family member").click();
  await page.getByText("Create sharing code").click();
  await expect(page.getByLabel("Your invite code")).toHaveValue("abc");
  await page.getByLabel("Have a code?").fill("xyz");
  await page.getByText("Connect and share my progress").click();
  await expect(page.getByText("Stay active · 2 / 3 days")).toBeVisible();
  await page.getByText("Notes with Maa").click();
  const notes = page
    .locator("details")
    .filter({ has: page.getByText("Notes with Maa") })
    .last();
  await expect(notes.getByText("Hi!")).toBeVisible();
  await notes.getByLabel("Listen in").selectOption("ta-IN");
  await notes.getByText("Prepare audio").click();
  await expect(notes.getByText("வணக்கம்")).toHaveAttribute("lang", "ta-IN");
  const audio = notes.getByLabel("Note from Maa", { exact: true });
  await expect(audio).toHaveAttribute("lang", "ta-IN");
  await audio.evaluate((el: HTMLAudioElement) => el.play());
  expect(await audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await notes.getByLabel("English note").fill("Hurry up");
  await notes.getByText("Check tone").click();
  await expect(notes.getByText(/may feel like pressure/)).toBeVisible();
  await notes.getByText("Suggest warmer wording").click();
  await notes.getByText("Use suggestion").click();
  expect(mine).toBe("");
  await notes.getByText("Send note", { exact: true }).click();
  await expect(notes.getByText(/You sent/)).toBeVisible();
  expect(mine).toBe("Want to walk together?");
  await notes.getByText("Remove my note").click();
  await expect(notes.getByText(/You sent/)).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Disconnect", { exact: true }).click();
  await expect(page.getByText("Disconnect", { exact: true })).toHaveCount(0);
});
