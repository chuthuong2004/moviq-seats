# Seats: product spec

Written before the code, from the brief. The AI agents build against this file; if the code and this file disagree, one of them is a bug.

## Problem

Organizers of small events need a link they can share that takes sign-ups up to a fixed number of seats, keeps a fair waitlist after that, and fills a seat by itself when someone drops out. Attendees need to know at once whether they have a seat or where they are in line.

## Users

- **Organizer:** creates an event, shares its link, checks who is coming.
- **Attendee:** opens the shared link (usually on a phone), signs up, may cancel later.

## Requirements (from the brief)

| # | Requirement |
| --- | --- |
| R1 | Create an event with title, date and time, capacity. |
| R2 | Event page shows details, seats left, the attendee list and the waitlist. |
| R3 | Sign up with name and email. Confirmed if there is room, otherwise on the waitlist with a visible position. |
| R4 | An attendee can cancel their spot. When a confirmed attendee cancels, the first person on the waitlist is promoted automatically. |

## Assumptions (the brief left these open)

| # | Assumption | Why |
| --- | --- | --- |
| A1 | No accounts or login. | Not in the brief; accounts would take most of the time budget. |
| A2 | Attendees cancel through a private link (`/r/<token>`), shown after sign-up and emailed. | Without accounts, something must stop people cancelling each other. See ADR 002. |
| A3 | One active sign-up per email per event, compared trimmed and lowercase. | Stops accidental double sign-ups and one person taking several seats with one address. |
| A4 | Waitlist is first come, first served; promotion is instant and needs no acceptance. | Simplest fair rule; acceptance windows need scheduled jobs (listed in "Next"). |
| A5 | Names are public on the event page; emails are never shown. | The brief asks for attendee lists; emails are personal data. |
| A6 | Leaving the waitlist promotes nobody; people behind move up one place. | No seat was freed. |
| A7 | Sign-up and cancel close when the event starts. | Changing a list for an event that already happened has no meaning. |
| A8 | Times are stored in UTC and shown in one zone (Asia/Ho_Chi_Minh, configurable). | The organizer's browser sends an exact instant, so the server never guesses a zone. |
| A9 | Capacity 1 to 10,000, fixed after creation. | Shrinking capacity raises a policy question I would ask the client about first. |
| A10 | Anyone can create an event. | No accounts (A1); organizer controls are the first "next" item. |
| A11 | The interface and emails are in English and Vietnamese; the URL is the same in both. | The team and many users are in Vietnam. Same URL keeps shared links working for everyone. See ADR 004. |
| A12 | Sign-up and event creation are rate limited per client IP (10 sign-ups per 10 minutes, 10 events per hour). | A public form with no accounts is an easy spam target. Numbers are a first guess to tune with real traffic. |

## Acceptance criteria

Each one has an automated test unless marked (manual).

- **AC1** With N seats and many simultaneous sign-ups, exactly N are confirmed; the rest get positions 1..k with no gaps or duplicates.
- **AC2** When a confirmed attendee cancels, the earliest waitlisted person becomes confirmed, in the same transaction.
- **AC3** When several confirmed attendees cancel at the same moment, each freed seat is filled exactly once.
- **AC4** A double-clicked cancel counts once.
- **AC5** Leaving the waitlist promotes nobody and moves later people up.
- **AC6** A second active sign-up with the same email (any case, extra spaces) is refused with a message that explains what to do.
- **AC7** After cancelling, the same email can sign up again, at the back of the line.
- **AC8** Sign-up and cancel are refused once the event has started.
- **AC9** Only a hash of the private-link token is stored; unknown tokens show "not found".
- **AC10** An event time picked as 19:00 at UTC+7 is stored as 12:00 UTC and shown as 19:00 (GMT+7).
- **AC11** A form with a mistake keeps everything the user typed and shows the error under the field. (manual, browser)
- **AC12** The app starts with one command, with demo data. (manual, `docker compose up`)
- **AC13** Every screen, validation message and email exists in English and Vietnamese; the two message files have the same keys. (test + manual)
- **AC14** A person promoted from the waitlist gets the email in the language they signed up in. (test for the stored language; email checked by hand in Mailpit)
- **AC15** Someone who signed up, or opened their private link, on this device sees their seat or waitlist position on the event page instead of the sign-up form. (test for the cookie format + manual)

## Non-functional

- **Correctness over throughput:** fine for events up to a few hundred seats and tens of sign-ups per second per event. See ADR 001 for where this stops.
- **Security:** parameterized SQL, server-side validation, hashed tokens, no personal data on public pages, Server Action origin check, basic rate limiting on sign-up and event creation.
- **Operability:** `/api/health` checks the database; the container restarts on failure; logs never contain tokens.
- **Accessibility:** WCAG AA contrast, labels on every field, keyboard-only flows work (see DESIGN.md).

## Out of scope for this version

Organizer editing and attendee removal, acceptance windows for promoted people, payments, recurring events, calendar invites, real-time updates.
