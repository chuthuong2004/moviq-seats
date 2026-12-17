# ADR 003: Send email after the commit, never inside the transaction

**Status:** accepted

## Context

Two emails exist: the attendee's private link after sign-up, and "a seat opened up" for a promoted person. Email servers are slow and fail. The seat change must not depend on them.

## Decision

- The seat change commits first. Email is sent afterwards with Next.js `after()`, so the user's redirect to their private page is never blocked by SMTP.
- Sending is best effort: every failure (bad config, database read, SMTP timeout) is caught and logged without the message body, because the body contains the private link. SMTP timeouts are a few seconds, not nodemailer's default 2 minutes.
- A failed email never undoes a sign-up or a promotion, and never stops the user from seeing their private link on screen.

## Options not taken

- **Send inside the transaction:** a slow SMTP server would hold the event lock (ADR 001) and stall every sign-up for that event.
- **Transactional outbox** (write the email to a table in the same transaction, send from a worker with retries): the right production answer, and listed as the first reliability item in "next". It needs a worker process, which is more than this version needs.

## Consequences

- If SMTP is down, the email is lost (logged). The private link is still on screen, and promoted people see their status on their private page.
