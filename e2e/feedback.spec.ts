import { expect, test } from "@playwright/test";

test("waveform follows audio, stays flat in silence and respects reduced motion", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const output = audio.createMediaStreamDestination();
      const oscillator = audio.createOscillator();
      oscillator.connect(output);
      window.addEventListener("test-input", () => oscillator.start(), { once: true });
      return output.stream;
    };
  });
  await page.route("**/api/command", (route) =>
    route.fulfill({ json: { transcript: "Two rotis" } }),
  );
  await page.goto("/#meals");
  await page.getByText("Add by voice").click();
  const wave = page.getByLabel("Audio waveform");
  const height = () =>
    wave.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext("2d")?.getImageData(0, 0, 1, el.height).data;
      return data?.filter((value, i) => i % 4 === 3 && value > 0).length;
    });
  await expect.poll(height).toBe(2);
  await page.evaluate(() => window.dispatchEvent(new Event("test-input")));
  await expect.poll(height).toBeGreaterThan(10);
  await expect(page.locator(".elapsed")).toHaveText(/0:0[1-9]/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(wave).toBeHidden();
  await page.getByText("Transcribe", { exact: true }).click();
  await expect(page.locator(".transcript")).toContainText("Two rotis");
  await expect(page.getByLabel("What did you eat?")).toHaveValue("Two rotis");
  await expect(wave).toHaveCount(0);
});

test("only complete macro estimates get an energy breakdown", async ({ page }) => {
  await page.goto("/#meals");
  const input = page.getByLabel("What did you eat?");
  const save = page.getByText("Save meal");
  await input.fill("Rice\nRough estimate · Protein 4 g · Carbs 32 g");
  await save.click();
  await expect(page.locator(".entries article")).toHaveCount(1);
  await expect(page.locator(".energy")).toHaveCount(0);
  await input.fill("Rice\nRough estimate · Protein 4 g · Carbs 32 g · Fat 1 g");
  await save.click();
  await expect(page.getByText("≈ 153 kcal")).toBeVisible();
  await expect(page.locator(".energy")).toHaveCount(1);
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});

test("completed routine shows recorded totals and opens the journal in place", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/#routine");
  await page.getByLabel("Minutes", { exact: true }).fill("3");
  await page.getByText("Begin routine").click();
  await page.getByLabel("Reps", { exact: true }).fill("7");
  await page.getByText("Save set 1").click();
  const finish = page.locator(".finish");
  await expect(finish).toContainText("1 day completed this week");
  await expect(finish.locator(".finish-stats strong")).toHaveText([
    "1",
    "1",
    "7",
    /^\d+:\d\d$/,
  ]);
  await expect(finish).toHaveCSS("animation-name", "none");
  await finish.getByText("Training journal").click();
  await finish.getByRole("textbox", { name: "Reflection", exact: true }).fill("Felt steady");
  await finish.getByText("Save reflection").click();
  await page.reload();
  await expect(finish).toBeVisible();
  await expect(finish).not.toContainText("Elapsed");
  await finish.getByText("Training journal").click();
  await expect(finish.getByRole("textbox", { name: "Reflection", exact: true })).toHaveValue(
    "Felt steady",
  );
  await page.getByText("Undo last set").click();
  await expect(finish).toHaveCount(0);
});
