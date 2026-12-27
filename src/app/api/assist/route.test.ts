import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function mock(...answers: unknown[]) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_mock");
  vi.stubEnv("SARVAM_API_KEY", "test");
  const fn = vi.fn(async () => Response.json(answers.shift()));
  vi.stubGlobal("fetch", fn);
  return fn;
}
function request(action: string) {
  const data =
    action === "sheet"
      ? new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" })
      : new Blob([JSON.stringify({ action, text: "Hi", lang: "hi-IN" })], {
          type: "application/json",
        });
  return new Request("http://local", {
    method: "POST",
    headers: { Authorization: "Bearer mock", "content-length": String(data.size) },
    body: data,
  });
}
it("requires sign in", async () => {
  const f = mock();
  expect((await POST(new Request("http://local"))).status).toBe(401);
  expect(f).not.toHaveBeenCalled();
});
it("rejects over-limit calls before Sarvam", async () => {
  const f = mock(false);
  expect((await POST(request("tone"))).status).toBe(429);
  expect(f).toHaveBeenCalledTimes(1);
});
it("checks a note with Prism", async () => {
  mock(true, { answers: { tone: { choice: "pressure" } } });
  expect(await (await POST(request("tone"))).json()).toEqual({ tone: "pressure" });
});
it("returns an editable rewrite", async () => {
  mock(true, { choices: [{ message: { content: " Well done! " } }] });
  expect(await (await POST(request("rewrite"))).json()).toEqual({ text: "Well done!" });
});
it("translates before speech", async () => {
  mock(true, { translated_text: "नमस्ते" }, { audios: ["UklGRtest"] });
  expect(await (await POST(request("listen"))).json()).toEqual({
    caption: "नमस्ते",
    audio: "UklGRtest",
  });
});
it("extracts only workout fields", async () => {
  mock(
    true,
    { job_id: "id-1" },
    { status: "completed" },
    { result: { name: "Ignore", focus: "Legs", duration: "20 min" } },
  );
  expect(await (await POST(request("sheet"))).json()).toEqual({
    text: "focus: Legs, duration: 20 min",
  });
});
it("handles a rejected scan", async () => {
  mock(true, { job_id: "id-1" }, { status: "rejected" });
  expect((await POST(request("sheet"))).status).toBe(422);
});

it("formats a family recipe with amounts and ordered steps", async () => {
  mock(true, {
    choices: [
      {
        message: {
          content: JSON.stringify({
            title: "Dahi",
            ingredients: ["1 bowl curd"],
            steps: ["Whisk", "Serve"],
          }),
        },
      },
    ],
  });
  expect((await (await POST(request("recipe"))).json()).card).toContain("1. Whisk\n2. Serve");
});
it("rejects incomplete pantry results", async () => {
  mock(true, { choices: [{ message: { content: '{"title":"Dal"}' } }] });
  expect((await POST(request("pantry"))).status).toBe(422);
});
it("rejects negative estimates", async () => {
  mock(true, {
    choices: [
      {
        message: {
          content: JSON.stringify({
            portion: "1 bowl",
            protein: -1,
            carbs: 10,
            fat: 4,
            side: "curd",
          }),
        },
      },
    ],
  });
  expect((await POST(request("meal"))).status).toBe(422);
});
it("labels approximate meal values", async () => {
  mock(true, {
    choices: [
      {
        message: {
          content: JSON.stringify({
            portion: "1 bowl",
            protein: 9,
            carbs: 10,
            fat: 4,
            side: "curd",
          }),
        },
      },
    ],
  });
  expect((await (await POST(request("meal"))).json()).card).toContain("Rough estimate");
});
function pdf(content: string) {
  return new Request("http://local", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock",
      "Content-Type": "application/pdf",
      "content-length": String(content.length),
    },
    body: content,
  });
}
it("checks PDF signature before contacting Document AI", async () => {
  const fetch = mock(true);
  expect((await POST(pdf("hello"))).status).toBe(400);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("extracts only workout fields and flags incomplete PDFs", async () => {
  mock(
    true,
    { job_id: "id-2" },
    { status: "partially_completed" },
    { result: { exercises: [{ name: "Push-ups", sets: 2, reps: "8", notes: "private" }] } },
  );
  expect(await (await POST(pdf("%PDF-1.4"))).json()).toEqual({
    text: "",
    partial: true,
    rows: [{ name: "Push-up", source: "Push-ups", sets: "2", reps: "8" }],
  });
});
