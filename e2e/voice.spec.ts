import { expect, test } from "@playwright/test";

// Two seconds of silent WAV data to exercise real browser playback without spending credits.
function silentClip() {
  const data = Buffer.alloc(44 + 32000);
  data.write("RIFF");
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(8000, 24);
  data.writeUInt32LE(16000, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  return data.toString("base64");
}

test("coach speaks only on request and follows set and language changes", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/coach?*", (route) => {
    calls.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { audio: silentClip() } });
  });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name });
  const language = page.getByLabel("Coach language");
  await language.selectOption("hi-IN");
  await expect(page.getByRole("status")).toContainText("एक सेट");
  expect(calls).toHaveLength(0);
  await button("Listen").click();
  await expect(button("Stop")).toBeVisible();
  await button("Log set 1").click();
  await expect(button("Listen")).toBeVisible();
  await language.selectOption("kn-IN");
  await expect(page.getByRole("status")).toContainText("ಮೊದಲ");
  await button("Listen").click();
  await button("Stop").click();
  expect(calls).toEqual(["?cue=start&lang=hi-IN", "?cue=first&lang=kn-IN"]);
});

test("a voice outage leaves logging and undo available", async ({ page }) => {
  await page.route("**/api/coach?*", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");
  await page.getByRole("button", { name: "Listen" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Sarvam key");
  await page.getByRole("button", { name: "Log set 1" }).click();
  await expect(page.getByRole("button", { name: "Undo last set" })).toBeEnabled();
});
