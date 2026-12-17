import type { Pool } from "pg";

export type RateLimit = { name: string; limit: number; windowSeconds: number };

export const SIGN_UP_LIMIT: RateLimit = { name: "sign-up", limit: 10, windowSeconds: 600 };
export const CREATE_EVENT_LIMIT: RateLimit = { name: "create-event", limit: 10, windowSeconds: 3600 };

/**
 * Counts one hit for `subject` (usually the client IP) and says whether it is still allowed.
 * Fixed window, one upsert, no read-then-write race. Old windows are deleted now and then.
 */
export async function hit(pool: Pool, rule: RateLimit, subject: string, now = new Date()): Promise<boolean> {
  const windowMs = rule.windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
  const { rows } = await pool.query<{ hits: number }>(
    `INSERT INTO rate_limits (key, window_start, hits) VALUES ($1, $2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`,
    [`${rule.name}:${subject}`, windowStart],
  );
  if (Math.random() < 0.01) {
    await pool.query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'");
  }
  return rows[0].hits <= rule.limit;
}

/**
 * The client IP for rate limiting. Proxies append the address they received the request from
 * to X-Forwarded-For, so with N trusted proxies in front of the app the client is the N-th
 * entry from the right; everything to its left was sent by the client and can be forged.
 * Set TRUSTED_PROXY_HOPS to the number of proxies (default 1: one load balancer or reverse
 * proxy). With no proxy at all, the header is whatever the client sent and the limit is best
 * effort; run behind a proxy in production (README "Production details").
 */
export function clientIp(headers: Headers, hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 1)): string {
  const entries = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const fromRight = entries[entries.length - Math.max(hops, 1)];
  return fromRight || headers.get("x-real-ip") || "unknown";
}
