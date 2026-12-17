# ADR 002: Private links instead of accounts

**Status:** accepted

## Context

The brief has no login, but cancelling must be limited to the person who signed up. Otherwise anyone could cancel anyone else from the public attendee list.

## Options

1. **Accounts** (password or OAuth). Most secure, but most of the time budget, and a big barrier for a one-off meetup sign-up.
2. **Email magic link to cancel.** Needs working email for every cancel, and verified addresses.
3. **A private link per sign-up** (`/r/<token>`), shown right after sign-up and emailed.
4. **Cancel by typing your email.** Anyone who knows (or guesses) your email could cancel your seat.

## Decision

Option 3. The token is 32 random bytes (256 bits, base64url). Only its SHA-256 hash is stored, so a database leak does not expose working links; a plain hash (no salt) is enough because the token is random, not a password. The private page renders `noindex` and `no-referrer`, so the token does not leak through search engines or the `Referer` header.

## Consequences

- Whoever has the link can cancel. That is the same trust model as most event tools' "manage booking" emails.
- A person who loses the link and the email cannot cancel. A "resend my link" form (send the link to the email on file, never show it on screen) is the first fix; it is in the README's "next" list.
- Email is not verified, so someone can sign up with another person's address. Rate limiting reduces abuse; verification is listed as next.

## Update: remembering the link on the device

Testing as a user showed the event page offering "Join the waitlist" to someone already on it, because the page did not know who was looking. The private links a device has used are now kept in an httpOnly, SameSite=Lax cookie (`my_spots`, at most 20 events, Secure when served over HTTPS), written after sign-up and when a private page is opened. The event page reads it and shows "your spot" instead of the form.

- It holds the same secret as the link, on the same device that already had the link. Page scripts cannot read it, and it is never logged.
- Clearing cookies only loses the shortcut; the link in the email still works.
- On a shared computer, the next person could open the private page from the event page. Same exposure as the link in that browser's history; acceptable for meetups, worth revisiting with accounts.

