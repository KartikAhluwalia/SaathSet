import { calendarUrl, schedule, scheduleSchema } from "../../../workout/schedule";

// Stateless Streamable HTTP for the Sarvam Indus Cowork custom connector.
// No account lookup, persistence, calendar writes or outbound requests.
const tool = {
  name: "plan_saathset_week",
  description:
    "Spread workout appointments across the user's available days. Return the local schedule and a downloadable ICS link. Never books anything.",
  inputSchema: scheduleSchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
};
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== "https://indus.sarvam.ai" && origin !== new URL(req.url).origin)
    return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return new Response(null, { status: 415 });
  const reader = req.body?.getReader();
  const decoder = new TextDecoder();
  let text = "",
    size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 16384) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    text += decoder.decode(value, { stream: true });
  }
  let msg: {
    jsonrpc?: string;
    id?: unknown;
    method?: unknown;
    params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> };
  } | null;
  try {
    msg = JSON.parse(text + decoder.decode());
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 },
    );
  }
  const { id, method, params } = msg ?? {};
  const base = { jsonrpc: "2.0", id: id ?? null };
  const ok = (result: object) => Response.json({ ...base, result });
  const error = (code: number, message: string) =>
    Response.json({ ...base, error: { code, message } });
  if (
    msg?.jsonrpc !== "2.0" ||
    typeof method !== "string" ||
    (id !== undefined && typeof id !== "string" && typeof id !== "number")
  )
    return error(-32600, "Invalid request");
  if (id === undefined) return new Response(null, { status: 202 });
  switch (method) {
    case "initialize": {
      const v = params?.protocolVersion ?? "";
      return ok({
        protocolVersion: ["2025-03-26", "2025-06-18", "2025-11-25"].includes(v)
          ? v
          : "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "saathset-cowork", version: "1.0.0" },
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: [tool] });
    case "tools/call": {
      if (params?.name !== tool.name) return error(-32602, "Unknown tool");
      const slots = schedule(params.arguments);
      if (!slots || !params.arguments)
        return ok({
          isError: true,
          content: [
            {
              type: "text",
              text: "Check Monday, distinct available days, session count, local time and duration.",
            },
          ],
        });
      const url = calendarUrl("https://saathset.vercel.app", params.arguments);
      return ok({
        content: [
          {
            type: "text",
            text: [
              ...slots.map((s) => `${s.day} ${s.start} to ${s.end} local time`),
              `Download calendar (.ics): ${url}`,
            ].join("\n"),
          },
        ],
      });
    }
    default:
      return error(-32601, "Method not found");
  }
}
