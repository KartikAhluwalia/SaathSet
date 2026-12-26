import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const send = (text: string) =>
  POST(
    new Request("http://localhost/api/plan", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  );
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("checks input and server credentials before spending credits", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "");
  expect((await send(" ")).status).toBe(400);
  expect((await send("a".repeat(301))).status).toBe(400);
  expect((await send("bench busy")).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
});
it("only returns validated constraints, even if the model invents a workout", async () => {
  const answer = { minutes: 15, energy: "low", equipment: "floor" };
  const api = vi.fn().mockResolvedValue(
    Response.json({
      choices: [{ message: { content: JSON.stringify({ ...answer, target: 99 }) } }],
    }),
  );
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubGlobal("fetch", api);
  expect(await (await send("I am tired")).json()).toEqual(answer);
  expect(JSON.parse(api.mock.calls[0]?.[1].body).model).toBe("sarvam-105b-conversations");
});
it("hides error details and rejects malformed output", async () => {
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response("secret", { status: 429 }))
      .mockResolvedValueOnce(Response.json({ choices: [] })),
  );
  const response = await send("busy");
  expect(response.status).toBe(429);
  expect(await response.text()).toBe("");
  expect((await send("busy")).status).toBe(502);
});

it("returns a clarification without allowing the model to choose a target", async () => {
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        choices: [{ message: { content: JSON.stringify({ clarify: "mood", target: 1 }) } }],
      }),
    ),
  );
  expect(await (await send("मन उदास है")).json()).toEqual({ clarify: "mood" });
});
