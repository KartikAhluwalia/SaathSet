import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("returns only supported preferences from the introduction", async () => {
  vi.stubEnv("SARVAM_API_KEY", "fake");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({ days: 4, age: 24, language: "hi-IN", minutes: 0 }),
            },
          },
        ],
      }),
    ),
  );
  const result = await POST(
    new Request("http://localhost/api/profile", {
      method: "POST",
      body: JSON.stringify({ text: "Four days a week, coach me in Hindi." }),
    }),
  );
  expect(await result.json()).toEqual({ days: 4, language: "hi-IN" });
});
