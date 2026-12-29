import { expect, it } from "vitest";
import { schedule } from "../../../workout/schedule";
import { GET as calendar } from "./calendar/route";
import { GET, OPTIONS, POST } from "./route";

const plan = {
  monday: "2026-12-28",
  available: ["Mon", "Tue", "Wed", "Fri"],
  sessions: 3,
  time: "07:00",
  minutes: 30,
};
function rpc(
  method: string,
  params: object = {},
  origin = "https://indus.sarvam.ai",
  id: number | null = 1,
) {
  return POST(
    new Request("https://saathset.vercel.app/api/cowork", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: id ?? undefined, method, params }),
    }),
  );
}
it("negotiates a stateless connector and discovers the tool", async () => {
  const init = await (await rpc("initialize", { protocolVersion: "2025-06-18" })).json();
  expect(init.result.protocolVersion).toBe("2025-06-18");
  expect((await rpc("notifications/initialized", {}, undefined, null)).status).toBe(202);
  expect((await (await rpc("tools/list")).json()).result.tools[0].name).toBe(
    "plan_saathset_week",
  );
  expect(GET(new Request("https://saathset.vercel.app/api/cowork")).status).toBe(405);
});
it("plans across New Year and exports floating local calendar events", async () => {
  const r = await (
    await rpc("tools/call", { name: "plan_saathset_week", arguments: plan })
  ).json();
  const text = r.result.content[0].text;
  expect(text).toContain("Fri 2027-01-01T07:00");
  const file = calendar(new Request(text.slice(text.indexOf("https://"))));
  expect(file.headers.get("content-type")).toContain("text/calendar");
  const body = await file.text();
  expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(body).toContain("DTSTART:20261230T070000\r\nDTEND:20261230T073000");
  // DTSTAMP records export time, which can itself be 29 December.
  expect(body.match(/^DTSTART:.*$/gm)).toEqual([
    "DTSTART:20261228T070000",
    "DTSTART:20261230T070000",
    "DTSTART:20270101T070000",
  ]);
});
it("rejects unexpected origins, invalid times, bad Mondays and impossible requests", async () => {
  expect((await rpc("tools/list", {}, "https://other.example")).status).toBe(403);
  for (const invalid of [
    { monday: "2026-02-30" },
    { monday: "2026-12-29" },
    { time: "07:00\nX" },
    { sessions: 5 },
    { available: ["Mon", "Wed", "Wed"] },
    { minutes: 0 },
  ]) {
    expect(schedule({ ...plan, ...invalid })).toBeNull();
  }
  expect(calendar(new Request("https://example.org/calendar")).status).toBe(400);
});
it("handles an appointment ending after midnight", () => {
  expect(schedule({ ...plan, available: ["Sun"], sessions: 1, time: "23:50" })?.[0]?.end).toBe(
    "2027-01-04T00:20",
  );
});
it("permits Indus preflight, discovery and initialization notifications", async () => {
  const origin = "https://indus.sarvam.ai";
  const pre = OPTIONS(
    new Request("https://saathset.vercel.app/api/cowork", {
      method: "OPTIONS",
      headers: {
        origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,mcp-protocol-version",
      },
    }),
  );
  expect(pre.status).toBe(204);
  expect(pre.headers.get("Access-Control-Allow-Headers")).toMatch(/MCP-Protocol-Version/i);
  expect(pre.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  for (const res of [
    pre,
    await rpc("initialize"),
    await rpc("tools/list"),
    await rpc("notifications/initialized", {}, origin, null),
  ]) {
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(origin);
  }
});
it("keeps other origins out of preflight and accepts server clients", async () => {
  const url = "https://saathset.vercel.app/api/cowork";
  const denied = OPTIONS(new Request(url, { headers: { origin: "https://other.example" } }));
  expect(denied.status).toBe(403);
  expect(denied.headers.has("Access-Control-Allow-Origin")).toBe(false);
  const result = await POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "tools/list" }),
    }),
  );
  expect(result.status).toBe(200);
  expect(result.headers.has("Access-Control-Allow-Origin")).toBe(false);
});
