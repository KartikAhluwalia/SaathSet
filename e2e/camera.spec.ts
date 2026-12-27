import { expect, test } from "@playwright/test";

test("permission denial keeps manual training available", async ({ page }) => {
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
  await page.getByRole("link", { name: /Camera rep counter/ }).click();
  await page.getByLabel("Exercise", { exact: true }).selectOption("curl");
  await page.getByText("Start camera").click();
  await expect(page.getByText(/Camera permission denied/)).toBeVisible();
  await page.getByText("Back to manual log").click();
  await expect(page.getByText("Log set 1")).toBeVisible();
});
test("local model starts and releases the camera", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 240;
          const id = setInterval(() => c.getContext("2d")?.fillRect(0, 0, 320, 240), 90);
          const stream = c.captureStream(12);
          const track = stream.getVideoTracks()[0];
          if (track) {
            const stop = track.stop.bind(track);
            track.stop = () => {
              stop();
              clearInterval(id);
              document.body.dataset.stopped = "yes";
            };
          }
          return stream;
        },
      },
    });
  });
  await page.goto("/#form");
  const exercise = page.getByLabel("Exercise", { exact: true });
  await exercise.selectOption("curl");
  await page.getByText("Start camera").click();
  await expect(page.getByText("Move into view")).toBeVisible({ timeout: 20000 });
  await exercise.selectOption("squat");
  await expect(page.getByRole("heading", { name: "Squats" })).toBeVisible();
  await expect(page.getByText(/Can’t see one full leg/)).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-stopped", "yes");
  await page.getByText("Stop camera").click();
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "yes");
});
