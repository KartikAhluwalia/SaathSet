import { createHash } from "node:crypto";
import { isIP } from "node:net";

const hourly = { assist: 24, sheet: 3, call: 2, command: 48, plan: 30, cue: 90 };
type Feature = keyof typeof hourly;
const counters = new Map<string, number>();
let period = -1;

// Same-origin guest mode is an explicit, public operation selector. It never grants a user identity.
export function guestRequest(req: Request) {
  return !req.headers.has("authorization") && req.headers.get("x-saathset-guest") === "1";
}

const increment = `local n=redis.call("INCR",KEYS[1])
if n==1 then redis.call("EXPIRE",KEYS[1],ARGV[1]) end
return n`;

export async function quota(req: Request, feature: Feature) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  // Next normalises loopback addresses in request.url. Compare the browser's actual Host.
  const requestURL = new URL(req.url);
  const host = req.headers.get("host") ?? requestURL.host;
  const protocol = process.env.VERCEL === "1" ? "https:" : requestURL.protocol;
  if (
    (origin && origin !== `${protocol}//${host}`) ||
    (site && site !== "same-origin" && site !== "none")
  )
    return new Response(null, { status: 403 });
  // Never use arbitrary client forwarding headers on an untrusted host.
  const ip = process.env.VERCEL === "1" ? req.headers.get("x-real-ip") : "";
  const client = ip && isIP(ip) ? ip : "shared";
  const now = Math.floor(Date.now() / 1000);
  const hour = Math.floor(now / 3600);
  if (period !== hour) {
    counters.clear();
    period = hour;
  }
  const id = createHash("sha256").update(`${hour}:${client}`).digest("hex");
  const windows = [
    [`total:${feature}:${hour}`, hourly[feature] * 20, 3600],
    [`${id}:${feature}:${hour}`, hourly[feature], 3600],
    [`${id}:burst:${Math.floor(now / 60)}`, 20, 60],
  ] as const;
  const denied = (seconds: number) =>
    new Response(null, {
      status: 429,
      headers: {
        "Retry-After": String(seconds - (now % seconds)),
        "Cache-Control": "no-store",
      },
    });
  for (const [key, max, seconds] of windows) {
    const n = counters.get(key) ?? 0;
    if (n >= max) return denied(seconds);
  }
  for (const [key] of windows) counters.set(key, (counters.get(key) ?? 0) + 1);

  // Optionally share limits across serverless instances. Fail closed on store failure.
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) return null;
  if (!url?.startsWith("https://") || !token) return new Response(null, { status: 503 });
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(
        windows.map(([key, , ttl]) => ["EVAL", increment, 1, `saathset:${key}`, ttl]),
      ),
    });
    if (!res.ok) throw Error();
    const results = await res.json();
    for (const [index, [, max, seconds]] of windows.entries()) {
      const count = results[index]?.result;
      if (!Number.isSafeInteger(count) || count < 1) throw Error();
      if (count > max) return denied(seconds);
    }
    return null;
  } catch {
    return new Response(null, { status: 503 });
  }
}
