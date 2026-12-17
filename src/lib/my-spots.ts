/**
 * Remembers, on this device, the private links of events the visitor signed up for, so the
 * event page can show "You are #2 on the waitlist" instead of the sign-up form again.
 *
 * The cookie holds the same secret as the private link (ADR 002): it is httpOnly (page
 * scripts cannot read it), SameSite=Lax, Secure in production, and never logged. Format:
 * "<eventId>.<token>~<eventId>.<token>", newest first, at most MAX_SPOTS entries.
 */
export const MY_SPOTS_COOKIE = "my_spots";
const MAX_SPOTS = 20;
const ENTRY = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{1,64})$/i;

export function parseMySpots(value: string | undefined): Map<string, string> {
  const spots = new Map<string, string>();
  for (const entry of (value ?? "").split("~")) {
    const match = ENTRY.exec(entry);
    if (match && !spots.has(match[1])) spots.set(match[1], match[2]);
  }
  return spots;
}

/** Cookie value with this event's token first; replaces an older token for the same event. */
export function addMySpot(value: string | undefined, eventId: string, token: string): string {
  const spots = parseMySpots(value);
  spots.delete(eventId);
  const entries = [`${eventId}.${token}`, ...[...spots].map(([id, t]) => `${id}.${t}`)];
  return entries.slice(0, MAX_SPOTS).join("~");
}

export const mySpotsCookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && (process.env.APP_URL ?? "").startsWith("https://"),
  maxAge: 60 * 60 * 24 * 180,
};
