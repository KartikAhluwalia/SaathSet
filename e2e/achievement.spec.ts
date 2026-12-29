import { expect, test } from "@playwright/test";

test("a completed workout exports a local PNG and undo removes the preview", async ({
  page,
}) => {
  await page.goto("/#train");
  const toggle = page.getByText("Share workout card");
  await expect(toggle).toHaveCount(0);
  for (const n of [1, 2, 3]) await page.getByText(`Log set ${n}`).click();
  await toggle.click();
  const card = page.locator(".achievement canvas");
  await expect(card).toHaveAttribute("aria-label", /Upper body .*3 sets · 1 exercise$/);
  const download = page.waitForEvent("download");
  await page.getByText("Download PNG").click();
  const image = await download;
  expect(image.suggestedFilename()).toMatch(/^SaathSet-\d{4}-\d{2}-\d{2}\.png$/);
  const stream = await image.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const png = Buffer.concat(chunks);
  expect(png.toString("ascii", 1, 4)).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1080);
  await page.getByText("Undo last set").click();
  await expect(toggle).toHaveCount(0);
});

test("file sharing uses only the card and leaves download available on failure", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        document.body.dataset.shared = JSON.stringify([
          Object.keys(data).sort(),
          data.files?.[0]?.type,
        ]);
        throw new DOMException("Unavailable", "NotAllowedError");
      },
    });
  });
  await page.goto("/#routine");
  await page.getByLabel("Minutes", { exact: true }).fill("3");
  await page.getByText("Begin routine").click();
  await page.getByLabel("Reps", { exact: true }).fill("8");
  await page.getByText("Save set 1").click();
  await page.getByText("Share workout card").click();
  await page.getByText("Share PNG").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-shared",
    JSON.stringify([["files", "title"], "image/png"]),
  );
  await expect(page.getByText(/Sharing is unavailable/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeEnabled();
});
