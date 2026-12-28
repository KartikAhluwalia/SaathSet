import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./[...path]/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function setup() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test");
  vi.stubEnv("SARVAM_AGENT_API_KEY", "server-only");
  vi.stubEnv("SARVAM_AGENT_ORG_ID", "org");
  vi.stubEnv("SARVAM_AGENT_WORKSPACE_ID", "work");
  vi.stubEnv("SARVAM_AGENT_APP_ID", "app");
}
const url =
  "https://local/api/voice/orgs/org/workspaces/work/apps/app/url?interaction_type=call";
const headers = { Authorization: "Bearer mock" };
it("keeps the key out of browser configuration and limits signing to one agent", async () => {
  setup();
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  expect(await (await GET(new Request("https://local/api/voice/config"))).json()).toEqual({
    org_id: "org",
    workspace_id: "work",
    app_id: "app",
  });
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await GET(new Request(url.replace("/app/", "/other/"), { headers }))).status).toBe(
    404,
  );
  expect(f).not.toHaveBeenCalled();
});
it("signs calls after quota validation and returns only SDK connection fields", async () => {
  setup();
  const f = vi
    .fn()
    .mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(
      Response.json({
        url: "wss://example.org/socket",
        reference_id: "id",
        unrelated: "secret",
      }),
    );
  vi.stubGlobal("fetch", f);
  expect(await (await GET(new Request(url, { headers }))).json()).toEqual({
    url: "wss://example.org/socket",
    reference_id: "id",
  });
  expect(f.mock.calls[1]?.[1].headers).toEqual({ "X-API-Key": "server-only" });
});
