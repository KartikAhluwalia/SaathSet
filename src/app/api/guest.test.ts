import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./assist/route";
import { quota } from "./quota";
import { GET } from "./voice/[...path]/route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function guest(data: object | Blob) {
  vi.stubEnv("SARVAM_API_KEY", "fixture");
  const blob =
    data instanceof Blob
      ? data
      : new Blob([JSON.stringify(data)], { type: "application/json" });
  return new Request("https://local/api/assist", {
    method: "POST",
    headers: {
      "content-length": String(blob.size),
      "X-SaathSet-Guest": "1",
      origin: "https://local",
    },
    body: blob,
  });
}
const answer = (v: object) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(v) } }] });
it("runs scoped pantry without a database session and returns only a checked card", async () => {
  const api = vi
    .fn()
    .mockResolvedValue(
      answer({ title: "Curd", ingredients: ["curd"], steps: ["Whisk"], secret: "ignored" }),
    );
  vi.stubGlobal("fetch", api);
  const result = await POST(guest({ action: "pantry", text: "curd" }));
  expect(await result.json()).toEqual({ card: "Curd\n\n• curd\n\n1. Whisk" });
  expect(api).toHaveBeenCalledTimes(1);
  expect(api.mock.calls[0]?.[0]).toBe("https://api.sarvam.ai/v2/chat/completions");
});
it("denies arbitrary operations, invalid signatures, large uploads, cross-site and mixed credentials", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  for (const action of [
    "send",
    "join",
    "read",
    "invite",
    "share",
    "family_note",
    "chat",
    "__proto__",
  ]) {
    expect((await POST(guest({ action, text: "hi" }))).status).toBe(400);
  }
  expect((await POST(guest(new Blob(["oops"], { type: "application/pdf" })))).status).toBe(400);
  expect(
    (await POST(guest(new Blob([new Uint8Array(3000001)], { type: "application/pdf" }))))
      .status,
  ).toBe(413);
  const req = guest({ action: "meal", text: "rice" });
  req.headers.set("origin", "https://other");
  expect((await POST(req)).status).toBe(403);
  req.headers.set("Authorization", "invalid");
  expect((await POST(req)).status).toBe(401);
  expect(api).not.toHaveBeenCalled();
});
it("limits suggestions to known same-group replacements and filters journal output", async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(answer({ name: "Invented" }))
    .mockResolvedValueOnce(answer({ question: "How did the squats feel?", other: "ignored" }));
  vi.stubGlobal("fetch", api);
  expect(
    (await POST(guest({ action: "alternative", text: "Push-up", choices: ["Glute bridge"] })))
      .status,
  ).toBe(400);
  expect(
    (await POST(guest({ action: "alternative", text: "Push-up", choices: ["Wall push-up"] })))
      .status,
  ).toBe(422);
  expect(
    await (await POST(guest({ action: "reflection", text: "Five squats" }))).json(),
  ).toEqual({ question: "How did the squats feel?" });
});
it("blocks excess document charges and allows a new hour", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-01-01T10:00Z"));
  const req = guest({});
  for (let i = 0; i < 3; i++) expect(await quota(req, "sheet")).toBeNull();
  expect((await quota(req, "sheet"))?.status).toBe(429);
  vi.advanceTimersByTime(3600000);
  expect(await quota(req, "sheet")).toBeNull();
});
it("fails closed on shared quota outage or exhaustion", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://store.invalid");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  const api = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(Response.json([{ result: 1 }, { result: 25 }, { result: 1 }]));
  vi.stubGlobal("fetch", api);
  for (const status of [503, 429])
    expect((await POST(guest({ action: "recipe", text: "Rice" }))).status).toBe(status);
  expect(api).toHaveBeenCalledTimes(2);
});
it("requires a bounded agent and only signs two scoped guest connections per hour", async () => {
  vi.stubEnv("SAATHSET_GUEST_AGENT", "");
  vi.stubEnv("SARVAM_AGENT_API_KEY", "test");
  for (const part of ["ORG", "WORKSPACE", "APP"]) vi.stubEnv(`SARVAM_AGENT_${part}_ID`, "id");
  const api = vi.fn(async () =>
    Response.json({ url: "wss://test.invalid/socket", reference_id: "a", private: "hidden" }),
  );
  vi.stubGlobal("fetch", api);
  const req = new Request(
    "https://local/api/voice/orgs/id/workspaces/id/apps/id/url?interaction_type=call",
    { headers: { "X-SaathSet-Guest": "1" } },
  );
  expect((await GET(req)).status).toBe(403);
  vi.stubEnv("SAATHSET_GUEST_AGENT", "bounded");
  for (let i = 0; i < 2; i++)
    expect(await (await GET(req)).json()).toEqual({
      url: "wss://test.invalid/socket",
      reference_id: "a",
    });
  expect((await GET(req)).status).toBe(429);
  expect(api).toHaveBeenCalledTimes(2);
});
