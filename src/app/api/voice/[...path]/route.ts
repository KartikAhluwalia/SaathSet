import { createClient } from "@supabase/supabase-js";
import { guestRequest, quota } from "../../quota";

const reply = (status: number, body: unknown = null) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET(request: Request) {
  const key = process.env.SARVAM_AGENT_API_KEY;
  const config = {
    org_id: process.env.SARVAM_AGENT_ORG_ID,
    workspace_id: process.env.SARVAM_AGENT_WORKSPACE_ID,
    app_id: process.env.SARVAM_AGENT_APP_ID,
  };
  const ready =
    key && Object.values(config).every((id) => id && /^[a-zA-Z0-9_-]{1,120}$/.test(id));
  const url = new URL(request.url);
  const guest = guestRequest(request);
  // A direct signed WebSocket bypasses our server after connection. Require operator
  // confirmation of a tool-free agent with provider-enforced duration limits.
  if (guest && process.env.SAATHSET_GUEST_AGENT !== "bounded") return reply(403);
  if (url.pathname === "/api/voice/config") return reply(200, ready ? config : null);
  if (!ready || !key) return reply(503);
  const path = `orgs/${config.org_id}/workspaces/${config.workspace_id}/apps/${config.app_id}/url`;
  if (
    url.pathname !== `/api/voice/${path}` ||
    url.searchParams.get("interaction_type") !== "call"
  )
    return reply(404);
  const auth = request.headers.get("authorization");
  try {
    if (guest) {
      const blocked = await quota(request, "call");
      if (blocked) return blocked;
    } else {
      if (!auth?.startsWith("Bearer ")) return reply(401);
      const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!dbUrl || !pub) return reply(503);

      const db = createClient(dbUrl, pub, {
        global: { headers: { Authorization: auth } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await db.rpc("use_feature", { kind: "note" });
      if (error) return reply(403);
      if (data !== true) return reply(429);
    }
    const res = await fetch(
      `https://apps.sarvam.ai/api/app-runtime/${path}?interaction_type=call`,
      {
        headers: { "X-API-Key": key },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
      },
    );
    if (!res.ok) return reply(res.status === 429 ? 429 : 502);
    const signed = await res.json();
    if (
      typeof signed?.url !== "string" ||
      new URL(signed.url).protocol !== "wss:" ||
      typeof signed.reference_id !== "string"
    )
      return reply(502);
    return reply(200, { url: signed.url, reference_id: signed.reference_id });
  } catch {
    return reply(502);
  }
}
