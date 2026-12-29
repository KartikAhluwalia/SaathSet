import { expect, type Page, test } from "@playwright/test";
import { silentClip } from "./audio";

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
async function camera(page: Page) {
  await page.addInitScript(() => {
    const active = new Set<MediaStreamTrack>();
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
            active.add(track);
            document.body.dataset.streams = String(active.size);
            const stop = track.stop.bind(track);
            track.stop = () => {
              stop();
              clearInterval(id);
              active.delete(track);
              document.body.dataset.streams = String(active.size);
            };
          }
          return stream;
        },
      },
    });
  });
}
test("local model starts and releases the camera", async ({ page }) => {
  await camera(page);
  const startupErrors: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.text().includes("Created TensorFlow Lite XNNPACK delegate")
    )
      startupErrors.push(message.text());
  });
  await page.goto("/#form");
  const exercise = page.getByLabel("Exercise", { exact: true });
  await exercise.selectOption("curl");
  await page.getByLabel("Rep target").selectOption("10");
  await page.getByText("Start camera").click();
  await expect(page.getByText("Move into view")).toBeVisible({ timeout: 20000 });
  expect(startupErrors).toEqual([]);
  const lens = page.locator(".lens");
  const video = lens.locator("video");
  const overlay = lens.locator("canvas");
  await expect(overlay).toHaveAttribute("width", "320");
  await expect(overlay).toHaveAttribute("height", "240");
  await expect(video).toHaveCSS("object-fit", "contain");
  await expect(overlay).toHaveCSS("object-fit", "contain");
  expect(await overlay.boundingBox()).toEqual(await video.boundingBox());
  await expect(page.getByText("Target · 10 reps")).toBeVisible();
  await expect(page.locator(".rep-dial circle").last()).toHaveAttribute(
    "stroke-dashoffset",
    "100",
  );
  await page.getByRole("button", { name: "Toggle light and dark theme" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("body")).toHaveAttribute("data-streams", "1");
  for (const [value, name, hint] of [
    ["push", "Push-ups", /Show your shoulder, elbow, wrist and hip/],
    ["wall", "Wall push-ups", /Show your shoulder, elbow, wrist and hip/],
    ["press", "Shoulder presses", /Face the camera with both arms/],
    ["lift", "Standing knee lifts", /Face the camera with shoulders/],
  ] as const) {
    await exercise.selectOption(value);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(page.getByText(hint)).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-streams", "1");
  }
  await exercise.selectOption("squat");
  await expect(page.getByRole("heading", { name: "Squats" })).toBeVisible();
  await expect(page.getByText(/Can’t see one full leg/)).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-streams", "1");
  await page.getByText("Stop camera").click();
  await expect(page.locator("body")).toHaveAttribute("data-streams", "0");
});
test("cancelling a squat camera keeps manual input and releases the stream", async ({
  page,
}) => {
  await camera(page);
  await page.goto("/#routine");
  await page.getByRole("combobox", { name: "Focus" }).selectOption("Legs");
  await page.getByText("Begin routine").click();
  await page.getByLabel("Reps", { exact: true }).fill("5");
  await page.getByText("Train with camera").click();
  await expect(page.getByText(/Can’t see one full leg/)).toBeVisible({ timeout: 20000 });
  await page.getByText("Cancel camera").click();
  await expect(page.locator("body")).toHaveAttribute("data-streams", "0");
  await expect(page.getByLabel("Reps", { exact: true })).toHaveValue("5");
  await expect(page.getByText("Undo last set")).toBeDisabled();
  await expect(page.getByText("Skip rest")).toHaveCount(0);
});

test("camera unavailable allows a retry and navigation releases each new stream", async ({
  page,
}) => {
  await camera(page);
  await page.goto("/#form");
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let first = true;
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (first) {
        first = false;
        throw new DOMException("No device", "NotFoundError");
      }
      return original(constraints);
    };
  });
  const start = page.getByText("Start camera");
  await start.click();
  await expect(page.getByText(/Camera unavailable/)).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await start.click();
    await expect(page.locator("body")).toHaveAttribute("data-streams", "1");
    await page.getByRole("link", { name: "Today", exact: true }).click();
    await expect(page.locator("body")).toHaveAttribute("data-streams", "0");
    await page.getByRole("link", { name: /Camera rep counter/ }).click();
  }
});

test("standalone camera uses the saved language for spoken cues and captions", async ({
  page,
}) => {
  await camera(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "saathset.profile.v1",
      JSON.stringify({
        language: "ta-IN",
        tone: "buddy",
        goal: "Stay active",
        days: 3,
        minutes: 20,
      }),
    ),
  );
  await page.route("**/api/coach?*", (r) => {
    expect(new URL(r.request().url()).searchParams.get("lang")).toBe("ta-IN");
    return r.fulfill({ json: { caption: "வணக்கம்", audio: silentClip() } });
  });
  await page.goto("/#form");
  await page.getByText("Start camera").click();
  await expect(page.getByLabel("Voice language")).toHaveValue("ta-IN", { timeout: 20000 });
  await page.getByText("Enable voice cues").click();
  await expect(page.getByText("வணக்கம்")).toHaveAttribute("lang", "ta-IN");
  await expect(page.getByText("Coach speaking…")).toBeVisible();
});
