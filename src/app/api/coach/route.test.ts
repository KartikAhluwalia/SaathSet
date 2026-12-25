import { afterEach, expect, it, vi } from "vitest";
import { cues, workoutCue } from "../../../workout/cues";
import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const request = (cue: string, lang: string) =>
  new Request(`http://localhost/api/coach?cue=${cue}&lang=${lang}`, { method: "POST" });
const audio = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";

it("maps progress and substitutions to the right coaching cue", () => {
  expect([0, 1, 2, 3].map((n) => workoutCue(n, false))).toEqual([
    "start",
    "first",
    "last",
    "done",
  ]);
  expect(workoutCue(1, true)).toBe("swap");
});

it("does not send arbitrary text, unsupported languages or a missing key to Sarvam", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "");
  expect((await POST(request("constructor", "en-IN"))).status).toBe(400);
  expect((await POST(request("start", "xx"))).status).toBe(400);
  expect((await POST(request("start", "en-IN"))).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
});

it("sends only a fixed Hindi cue and reuses the clip across simultaneous requests", async () => {
  const api = vi.fn().mockResolvedValue(Response.json({ audios: [audio] }));
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  const responses = await Promise.all([
    POST(request("first", "hi-IN")),
    POST(request("first", "hi-IN")),
  ]);
  expect(api).toHaveBeenCalledTimes(1);
  const [url, options] = api.mock.calls[0] ?? [];
  expect(url).toBe("https://api.sarvam.ai/text-to-speech");
  expect(options.headers["api-subscription-key"]).toBe("test-key");
  expect(JSON.parse(options.body)).toMatchObject({
    text: cues.first["hi-IN"],
    language_code: "hi-IN",
    model: "bulbul:v3",
  });
  for (const response of responses) expect(await response.json()).toEqual({ audio });
});

it("allows retry after a failed response and never relays provider errors", async () => {
  const api = vi
    .fn()
    .mockRejectedValueOnce(new Error("private detail"))
    .mockResolvedValueOnce(Response.json({ audios: [] }))
    .mockResolvedValueOnce(Response.json({ audios: [audio] }));
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  const play = () => POST(request("swap", "kn-IN"));
  const failure = await play();
  expect(failure.status).toBe(502);
  expect(await failure.text()).toBe("");
  expect((await play()).status).toBe(502);
  expect(await (await play()).json()).toEqual({ audio });
});
