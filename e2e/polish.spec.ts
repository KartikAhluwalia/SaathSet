import { expect, test } from "@playwright/test";

test("guest introduction and links are keyboard accessible and dismissal persists", async ({
  page,
}) => {
  await page.goto("/");
  const welcome = page.getByLabel("Welcome to SaathSet");
  await expect(welcome).toContainText(
    "Your workouts, nutrition and family. Together, in your language.",
  );
  const explore = welcome.locator("summary");
  await explore.focus();
  await page.keyboard.press("Enter");
  await expect(welcome.getByRole("link", { name: "log a meal" })).toHaveAttribute(
    "href",
    "#meals",
  );
  await welcome.getByRole("button", { name: "Dismiss introduction" }).press("Enter");
  await page.reload();
  await expect(page.getByText("Start workout")).toBeVisible();
  await expect(welcome).toHaveCount(0);
});

test("a failed history read can be retried without losing a meal draft", async ({ page }) => {
  await page.goto("/#meals");
  await page.evaluate(() => localStorage.setItem("saathset.guest.kitchen.v1", "invalid"));
  await page.reload();
  const meal = page.getByLabel("What did you eat?");
  await meal.fill("Rajma and rice");
  await expect(page.getByText("Save meal")).toBeDisabled();
  await page.evaluate(() => localStorage.removeItem("saathset.guest.kitchen.v1"));
  await page.getByText("Retry history").click();
  await expect(meal).toHaveValue("Rajma and rice");
  await expect(page.getByText("Save meal")).toBeEnabled();
});

test("leaving Meals stops the microphone without uploading the clip", async ({ page }) => {
  let uploads = 0;
  await page.route("**/api/command", (r) => {
    uploads++;
    return r.abort();
  });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const stream = context.createMediaStreamDestination().stream;
      const track = stream.getAudioTracks()[0];
      if (!track) throw Error("Audio track missing");
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        document.body.dataset.mic = track.readyState;
      };
      return stream;
    };
  });
  await page.goto("/#meals");
  await page.getByText("Add by voice").click();
  await expect(page.getByText("Listening to your voice…")).toBeVisible();
  await page.getByRole("button", { name: "Toggle light and dark theme" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByText("Listening to your voice…")).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-mic", "ended");
  await page.getByRole("link", { name: "Train", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-mic", "ended");
  expect(uploads).toBe(0);
});

test("primary screens fit narrow phones through large desktops", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const dock = page.getByRole("navigation");
  await expect(dock).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [320, 680],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    if (width < 850 !== (info.project.name === "mobile")) continue;
    await page.setViewportSize({ width, height });
    for (const name of ["Today", "Train", "Meals", "Family"]) {
      const link = dock.getByRole("link", { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${name} at ${width}`,
      ).toBeLessThanOrEqual(width);
      if (name === "Today") {
        const end = await page
          .getByText("Start workout")
          .evaluate((el) => el.getBoundingClientRect().bottom);
        expect(end).toBeLessThan(await dock.evaluate((el) => el.getBoundingClientRect().top));
      }
    }
  }
});
