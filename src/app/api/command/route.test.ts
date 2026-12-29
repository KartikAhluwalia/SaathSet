import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const clip = (type = "audio/webm", size = 32) =>
  new Request("http://localhost/api/command", {
    method: "POST",
    body: new Blob([new Uint8Array(size)], { type }),
    headers: { "Content-Length": String(size) },
  });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("rejects invalid uploads before using any credits", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "");
  expect((await POST(clip())).status).toBe(503);
  expect((await POST(clip("text/html"))).status).toBe(415);
  expect((await POST(clip("audio/mp4", 600000))).status).toBe(413);
  expect(api).not.toHaveBeenCalled();
});
it("forwards a bounded clip to Saaras and returns only the transcript", async () => {
  const api = vi
    .fn()
    .mockResolvedValue(Response.json({ transcript: "  Bench is busy. ", private: "hidden" }));
  vi.stubGlobal("fetch", api);
  vi.stubEnv("SARVAM_API_KEY", "test-only");
  expect(await (await POST(clip())).json()).toEqual({ transcript: "Bench is busy." });
  const [url, options] = api.mock.calls[0] ?? [];
  expect(url).toBe("https://api.sarvam.ai/speech-to-text");
  expect(options.body.get("file").size).toBe(32);
  expect(options.body.get("model")).toBe("saaras:v4");
  expect(options.body.get("mode")).toBe("translate");
});
it("does not relay provider errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("provider detail", { status: 429 })),
  );
  vi.stubEnv("SARVAM_API_KEY", "test-only");
  const result = await POST(clip());
  expect(result.status).toBe(429);
  expect(await result.text()).toBe("");
});
it("rejects mismatched clip lengths without contacting transcription", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  vi.stubEnv("SARVAM_API_KEY", "test");
  const req = clip();
  req.headers.set("content-length", "2");
  expect((await POST(req)).status).toBe(413);
  expect(f).not.toHaveBeenCalled();
});
