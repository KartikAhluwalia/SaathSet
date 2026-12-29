import { expect, test } from "@playwright/test";

test("guest previews the Cowork request and can recover from too few days", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Weekly recap" }).click();
  await page.getByText("Plan the following week with Cowork").click();
  const panel = page.locator(".cowork-week");
  await panel.getByLabel("Wed").uncheck();
  await expect(panel.getByRole("alert")).toBeVisible();
  await panel.getByLabel("Sessions").selectOption("2");
  const preview = await panel.getByLabel("Cowork prompt").inputValue();
  expect(preview).toContain("Google Calendar");
  expect(preview).toContain("Do not create");
  expect(preview).not.toMatch(/Sets logged|plan_saathset_week/);
  expect(preview.match(/07:00 to/g)).toHaveLength(2);
  await panel.getByRole("combobox", { name: "Connector" }).selectOption("custom");
  const prompt = await panel.getByLabel("Cowork prompt").inputValue();
  expect(prompt).toContain("plan_saathset_week");
  const args = JSON.parse(prompt.split("\n")[1] ?? "");
  expect(args.available).toEqual(["Mon", "Fri"]);
  const result = await page.request.post("/api/cowork", {
    data: {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "plan_saathset_week", arguments: args },
    },
  });
  const text = (await result.json()).result.content[0].text;
  const link = new URL(text.slice(text.indexOf("https://")));
  const file = await page.request.get(link.pathname + link.search);
  expect((await file.text()).match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("the production handler exposes one scheduling tool and returns importable local appointments", async ({
  request,
}) => {
  const call = async (method: string, params: object = {}) => {
    const res = await request.post("/api/cowork", {
      data: { jsonrpc: "2.0", id: 1, method, params },
    });
    expect(res.ok()).toBe(true);
    return (await res.json()).result;
  };
  const tools = (await call("tools/list")).tools;
  expect(tools).toHaveLength(1);
  expect(tools[0].name).toBe("plan_saathset_week");
  const result = await call("tools/call", {
    name: tools[0].name,
    arguments: {
      monday: "2027-01-04",
      available: ["Mon", "Wed", "Fri"],
      sessions: 3,
      time: "07:00",
      minutes: 30,
    },
  });
  const link = new URL(result.content[0].text.split("Download calendar (.ics): ")[1]);
  expect(link.origin).toBe("https://saathset.vercel.app");
  const calendar = await request.get(link.pathname + link.search);
  expect(calendar.headers()["content-type"]).toContain("text/calendar");
  expect((await calendar.text()).match(/^DTSTART:.*$/gm)).toEqual([
    "DTSTART:20270104T070000",
    "DTSTART:20270106T070000",
    "DTSTART:20270108T070000",
  ]);
});
