import type { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clientIp, hit } from "@/lib/rate-limit";
import { resetDatabase, testPool } from "./helpers";

let pool: Pool;
beforeEach(async () => {
  pool ??= testPool();
  await resetDatabase(pool);
});
afterAll(async () => {
  await pool?.end();
});

const rule = { name: "test", limit: 3, windowSeconds: 60 };

describe("rate limit", () => {
  it("allows up to the limit per window, also when the hits arrive at the same moment", async () => {
    const now = new Date("2026-12-20T10:00:05Z");
    const results = await Promise.all(Array.from({ length: 5 }, () => hit(pool, rule, "1.2.3.4", now)));
    expect(results.filter(Boolean)).toHaveLength(3);
    // Another client is not affected, and the next window starts fresh.
    expect(await hit(pool, rule, "5.6.7.8", now)).toBe(true);
    expect(await hit(pool, rule, "1.2.3.4", new Date("2026-12-20T10:01:00Z"))).toBe(true);
  });

  it("ignores X-Forwarded-For entries the client wrote, so a forged header cannot dodge the limit", () => {
    // The client sent "1.1.1.1"; the one trusted proxy appended the real address 9.9.9.9.
    const forged = new Headers({ "x-forwarded-for": "1.1.1.1, 9.9.9.9" });
    expect(clientIp(forged, 1)).toBe("9.9.9.9");
    // Two proxies: client 9.9.9.9 -> CDN appends it -> load balancer appends the CDN (10.0.0.1).
    expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 9.9.9.9, 10.0.0.1" }), 2)).toBe("9.9.9.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
