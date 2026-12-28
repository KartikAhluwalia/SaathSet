import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const body = { action: "dub", lang: "hi-IN", days: 1, sets: 3 };
function call(input: object) {
  return POST(
    new Request("https://example.org/api/studio", {
      method: "POST",
      headers: { Authorization: "Bearer fake" },
      body: JSON.stringify(input),
    }),
  );
}
const mock = vi.fn(async (url: string, options?: RequestInit) => {
  if (url.includes("/auth/v1/user"))
    return Response.json({ id: "owner", email: "a@example.org" });
  if (url.endsWith("/text-to-speech"))
    return Response.json({ audios: [Buffer.from("RIFFxxxxWAVE").toString("base64")] });
  if (url.endsWith("/jobs"))
    return Response.json({
      data: { job_id: "sample", upload_url: "https://upload.example.org/" },
    });
  if (url.endsWith("live-status")) return Response.json({ data: { status: "completed" } });
  if (url.endsWith("export-status"))
    return Response.json({
      data: {
        exports: [
          {
            status: "completed",
            export_type: "audio",
            download_url: "https://audio.example.org/",
          },
        ],
      },
    });
  if (options?.method === "PUT" || url.endsWith("/start")) return Response.json({});
  throw Error();
});
beforeEach(() => {
  vi.stubEnv("SARVAM_API_KEY", "test-only");
  vi.stubEnv("SAATHSET_STUDIO_USER_ID", "owner");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fake");
  vi.stubGlobal("fetch", mock);
});
afterEach(() => {
  mock.mockClear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("blocks another account before any paid request", async () => {
  vi.stubEnv("SAATHSET_STUDIO_USER_ID", "different");
  expect((await call(body)).status).toBe(403);
  expect(mock).toHaveBeenCalledTimes(1);
});
it("rejects invalid totals and forged jobs", async () => {
  expect((await call({ ...body, days: 8 })).status).toBe(400);
  expect((await call({ action: "check", id: "sample", ticket: "wrong" })).status).toBe(403);
  expect(mock).toHaveBeenCalledTimes(2);
});
it("uploads only generated audio without credentials and returns a signed export", async () => {
  const job = await (await call({ ...body, note: "private" })).json();
  expect(job.id).toBe("sample");
  expect(mock.mock.calls[1]?.[1]?.body).not.toContain("private");
  expect(JSON.parse(String(mock.mock.calls[2]?.[1]?.body))).toMatchObject({
    voice_cloning: false,
    target_langs: ["hi-IN"],
  });
  expect(mock.mock.calls[3]?.[1]?.headers).toEqual({
    "Content-Type": "audio/wav",
    "x-ms-blob-type": "BlockBlob",
  });
  expect(await (await call({ ...job, action: "check" })).json()).toEqual({
    url: "https://audio.example.org/",
  });
});
