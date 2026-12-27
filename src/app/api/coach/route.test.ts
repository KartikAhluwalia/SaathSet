import { afterEach, expect, it, vi } from "vitest";
import { cues } from "../../../workout/cues";
import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const request = (cue: string, lang: string, tone = "buddy") =>
  new Request(`http://localhost/api/coach?cue=${cue}&lang=${lang}&tone=${tone}`, {
    method: "POST",
  });
const audio = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=";

it("does not send arbitrary text, unsupported languages or a missing key to Sarvam", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "");
  expect((await POST(request("constructor", "en-IN"))).status).toBe(400);
  expect((await POST(request("start", "en-IN", "toString"))).status).toBe(400);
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
    text: cues.buddy.first["hi-IN"],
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

it("keeps Buddy and Calm recordings separate for the same language and set", async () => {
  const api = vi
    .fn()
    .mockImplementation(() => Promise.resolve(Response.json({ audios: [audio] })));
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  for (const tone of ["buddy", "calm", "buddy"]) {
    expect((await POST(request("start", "hi-IN", tone))).ok).toBe(true);
  }
  expect(api.mock.calls.map(([, options]) => JSON.parse(options.body))).toMatchObject([
    { text: cues.buddy.start["hi-IN"], speaker: "shubh", pace: 1.04 },
    { text: cues.calm.start["hi-IN"], speaker: "kavya", pace: 0.93 },
  ]);
});

it.each(["bn-IN", "gu-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN"])(
  "translates a fixed cue before speech and caches both for %s",
  async (lang) => {
    const api = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ translated_text: "Example translation" }))
      .mockResolvedValueOnce(Response.json({ audios: [audio] }));
    vi.stubGlobal("fetch", api);
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    for (let i = 0; i < 2; i++)
      expect(await (await POST(request("first", lang))).json()).toEqual({
        audio,
        caption: "Example translation",
      });
    expect(api).toHaveBeenCalledTimes(2);
    expect(api.mock.calls[0]?.[0]).toBe("https://api.sarvam.ai/translate");
    expect(JSON.parse(api.mock.calls[0]?.[1].body)).toMatchObject({
      input: cues.buddy.first["en-IN"],
      target_language_code: lang,
      model: "mayura:v1",
      mode: "modern-colloquial",
    });
    expect(JSON.parse(api.mock.calls[1]?.[1].body)).toMatchObject({
      text: "Example translation",
      language_code: lang,
    });
  },
);
it("never synthesises empty translations and allows a retry", async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ translated_text: " " }))
    .mockResolvedValueOnce(Response.json({ translated_text: "வணக்கம்" }))
    .mockResolvedValueOnce(Response.json({ audios: [audio] }));
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  expect((await POST(request("swap", "ta-IN"))).status).toBe(502);
  expect(api).toHaveBeenCalledTimes(1);
  expect((await POST(request("swap", "ta-IN"))).ok).toBe(true);
});
