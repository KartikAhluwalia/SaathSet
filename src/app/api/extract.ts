import { quota } from "./quota";
export async function extract(
  request: Request,
  prompt: string,
  parse: (raw: unknown) => unknown,
) {
  if (Number(request.headers.get("content-length")) > 4096)
    return new Response(null, { status: 413 });
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 300) return new Response(null, { status: 400 });
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return new Response(null, { status: 503 });
  const blocked = await quota(request, "plan");
  if (blocked) return blocked;
  try {
    const response = await fetch("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json", "api-subscription-key": key },
      body: JSON.stringify({
        model: "sarvam-105b-conversations",
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: text },
        ],
        max_tokens: 150,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
    });
    if (!response.ok)
      return new Response(null, { status: response.status === 429 ? 429 : 502 });
    const result = await response.json();
    const raw = JSON.parse(result.choices[0].message.content);
    const input = parse(raw);
    if (!input) return new Response(null, { status: 422 });
    return Response.json(input, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
