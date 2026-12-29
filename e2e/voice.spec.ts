import { expect, type Page, test } from "@playwright/test";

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

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

async function openWorkout(page: Page) {
  const calls: string[] = [];
  const audio = silentClip();
  await page.route("**/api/coach?*", (route) => {
    calls.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { audio } });
  });
  await page.goto("/#train");
  return calls;
}

test("one tap starts a session and each new set or swap takes over the audio", async ({
  page,
}) => {
  const calls = await openWorkout(page);
  await page.getByLabel("Coach language").selectOption("hi-IN");
  await expect(page.getByRole("status")).toContainText("डम्बल तुम्हारे");
  expect(calls).toHaveLength(0);
  for (const [action, cue] of [
    ["Start coach", "start"],
    ["Log set 1", "first"],
    ["Bench busy? Switch to floor", "swap"],
    ["Log set 2", "splitFloor"],
    ["Log set 3", "twoFloor"],
  ] as const) {
    await button(page, action).click();
    await expect.poll(() => calls.at(-1)).toBe(`?cue=${cue}&lang=hi-IN&tone=buddy`);
    await expect(button(page, "Stop cue")).toBeVisible();
  }
  await expect(page.getByRole("status")).toContainText("एक बेंच पर, दो फ़्लोर पर");
  expect(calls).toHaveLength(5);
  await button(page, "Undo last set").click();
  await expect(button(page, "Replay cue")).toBeVisible();
  await page.getByLabel("Workout backdrop").selectOption({ label: "Delhi" });
  // Wait longer than the cue debounce to catch unwanted speech on undo or city changes.
  await page.waitForTimeout(450);
  expect(calls).toHaveLength(5);
});

test("changing tone or language replaces a clip, replay is local and mute persists through logging", async ({
  page,
}) => {
  const calls = await openWorkout(page);
  await button(page, "Start coach").click();
  await expect(button(page, "Stop cue")).toBeVisible();
  await page.getByLabel("Coach style").selectOption("calm");
  await expect.poll(() => calls.length).toBe(2);
  await expect(page.getByRole("status")).toContainText("at your pace");
  await page.getByLabel("Coach language").selectOption("kn-IN");
  await expect.poll(() => calls.at(-1)).toBe("?cue=start&lang=kn-IN&tone=calm");
  await expect(page.getByRole("status")).toContainText("ಮೊದಲ");
  await button(page, "Stop cue").click();
  await button(page, "Replay cue").click();
  await expect(button(page, "Stop cue")).toBeVisible();
  await button(page, "Mute coach").click();
  await button(page, "Log set 1").click();
  await expect(button(page, "Start coach")).toBeVisible();
  await page.waitForTimeout(450);
  expect(calls).toHaveLength(3);
});

test("a late response cannot speak over the current exercise", async ({ page }) => {
  const calls: string[] = [];
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/coach?*", async (route) => {
    const cue = new URL(route.request().url()).searchParams.get("cue") ?? "";
    calls.push(cue);
    if (cue === "start") await gate;
    await route.fulfill({ json: { audio: silentClip() } });
  });
  await page.goto("/#train");
  await button(page, "Start coach").click();
  await expect.poll(() => calls).toEqual(["start"]);
  await button(page, "Bench busy? Switch to floor").click();
  await expect(button(page, "Stop cue")).toBeVisible();
  await button(page, "Stop cue").click();
  release();
  await page.waitForTimeout(400);
  await expect(button(page, "Replay cue")).toBeVisible();
  expect(calls).toEqual(["start", "floorStart"]);
});

test("a voice outage leaves logging and undo available", async ({ page }) => {
  await page.route("**/api/coach?*", (route) => route.fulfill({ status: 503 }));
  await page.goto("/#train");
  await button(page, "Start coach").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Sarvam key");
  await button(page, "Log set 1").click();
  await expect(button(page, "Undo last set")).toBeEnabled();
});

test("translated cues start on demand and cannot follow a switch back to English", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/coach?*", (r) => {
    const lang = new URL(r.request().url()).searchParams.get("lang");
    calls.push(String(lang));
    return r.fulfill({
      json: { audio: silentClip(), caption: lang === "ta-IN" ? "வணக்கம்" : "" },
    });
  });
  await page.goto("/#train");
  const picker = page.getByLabel("Coach language");
  await expect(picker.locator("option")).toHaveCount(11);
  await picker.selectOption("ta-IN");
  await expect(page.getByText(/Start coach for translated/)).toBeVisible();
  expect(calls).toHaveLength(0);
  await button(page, "Start coach").click();
  await expect(page.getByText("வணக்கம்")).toBeVisible();
  await picker.selectOption("en-IN");
  await expect(page.getByText("வணக்கம்")).toHaveCount(0);
  await expect(page.getByText("Log set 1")).toBeVisible();
});

test("leaving a playing coach closes audio and returning does not replay", async ({ page }) => {
  await page.addInitScript(() => {
    const close = AudioContext.prototype.close;
    AudioContext.prototype.close = function () {
      document.body.dataset.closed = "yes";
      return close.call(this);
    };
  });
  const calls = await openWorkout(page);
  await button(page, "Start coach").click();
  await expect(button(page, "Stop cue")).toBeVisible();
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-closed", "yes");
  await page.getByText("Start workout").click();
  await expect(button(page, "Start coach")).toBeVisible();
  expect(calls).toHaveLength(1);
});
