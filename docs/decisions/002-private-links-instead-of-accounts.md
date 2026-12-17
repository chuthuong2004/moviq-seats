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
