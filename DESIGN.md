# Seats design system

The design source of truth. Read this before building or changing any screen. If a screen needs something this file does not cover, add it here first, then build it.

## Who and what

- **Product:** sign-ups for small community events (meetups, workshops, game nights), 5 to 200 seats.
- **Attendees** open a link someone shared, usually on a phone. They need to answer one question in a glance: *is there a seat for me?* Then sign up in under 30 seconds.
- **Organizers** create an event once and then share its link. They check who is coming.
- **Primary job of every screen:** make the seat situation obvious, then make the next action obvious.

## The one memorable thing: the seat map

Capacity is drawn as a room of seats, not as a progress bar. Each seat is a small seat glyph (backrest and cushion): taken seats are filled seat blue, free seats are outlined. Below a dashed line, the people waiting are a numbered row of amber circles. The numbering is real information (it *is* a queue), so the waitlist is the only numbered list in the app.

- Up to 40 seats: large glyphs (32–36px), rows of up to 10. Up to 120: small glyphs (20–24px). Over 120: a bar, with the numbers next to it.
- A legend under the map spells out the counts in text (Taken 3, Free 0, Waiting 2). The map itself is `aria-hidden`; the legend and the sentence above it carry the meaning.
- In lists (home page) the compact form is a thin bar: seat blue while seats are free, amber when full. A full event must never look like a "complete" progress bar.

## Supporting elements

- **Calendar tile** (`DateTile`): month on a seat-blue band, day large, weekday under it ("Thg 12 / 20 / CN", "Dec / 20 / Sun"). Used wherever an event is named, so dates can be scanned at a glance. Decorative; the full date is always in a `<time>` element next to it.
- **The ticket** (private page): the event on top, a dashed tear line with notches, then where you stand (a big check for a seat, a big amber `#2` for the waitlist), then the actions. It is the attendee's proof of their spot, so it should look like one.
- **Person avatars**: initials in a soft circle (seat blue for attendees). Waitlist rows use the numbered amber circle instead.

Everything else stays quiet so these carry the page.

## Color

Tokens live in `src/app/globals.css` as shadcn CSS variables. Use the token, never a raw hex in components.

| Token | Hex | Use |
| --- | --- | --- |
| `--foreground` (ink) | `#18233B` | Text, headings |
| `--background` (canvas) | `#F4F6FA` | Page background |
| `--card` (paper) | `#FFFFFF` | Surfaces that hold a form or a list |
| `--primary` (seat blue) | `#2F54EB` | Taken seats, primary buttons, focus ring |
| `--primary-soft` | `#E8EDFD` | Avatars, "seats left" badge |
| `--seat-free` | `#CBD3E1` | Outline of a free seat |
| `--queue` / `--queue-soft` | `#9A5B00` / `#FCF1DC` | Waitlist: text and its background |
| `--success` | `#1F7A52` | "You have a seat" |
| `--destructive` | `#C8372D` | Cancel actions, errors |
| `--muted-foreground` | `#5B6780` | Secondary text (4.9:1 on canvas) |

Rules:
- Blue means "a seat". Amber means "waiting". Do not use either for decoration.
- Every text color passes WCAG AA (4.5:1) on the surface it sits on.
- No gradients, no shadows except the card's hairline border.

## Type

One family: **Be Vietnam Pro**, self-hosted through `@fontsource/be-vietnam-pro` (weights 400, 500, 600, 700) so the build makes no call to Google Fonts. It was chosen because the product ships in Vietnamese and English: it is drawn for Vietnamese, so stacked diacritics (ễ, ặ, ỗ) sit cleanly instead of colliding with the line above, and it still reads as a crisp geometric sans in English. One family keeps the page quiet; hierarchy comes from weight and size, not from a second face.

| Role | Weight | Use |
| --- | --- | --- |
| Display | 700, tracking -0.02em | Page titles, the big seat number, event titles |
| Labels and buttons | 500–600 | Field labels, buttons, badges, list names |
| Text | 400 | Everything else |

Scale (rem): 0.875 small (`text-sm`) · 0.9375 body · 1.125 lead · 1.25 h2 · 2.25 h1 · 3 seat number. Line height 1.5 for text and 1.15 for display; never tighter, or Vietnamese marks clip. Body line length stays under 70 characters.

Rules:
- Sentence case everywhere. No all-caps labels, no tracked-out eyebrows above headings.
- Numbers that change (seats, positions) use `tabular-nums`.
- The big seat number is the only very large text on a page.

## Layout

- Left-aligned. One column on phones.
- **Home:** event cards, two columns from 768px. Each card: calendar tile, title, time, then availability badge, "taken/total" and the bar.
- **Event page** from 768px: header (calendar tile, title, full date) across the top, then two columns. Left (wider): the seat card (status sentence, seat map, legend) and the people card (going, waitlist). Right (360px, sticky): the sign-up card, or "your spot" if this device already signed up. On phones the order is header, seat card, sign-up card, people card: the action comes before the lists.
- **Private page:** one ticket, `max-w-xl`.
- Forms (create event): one column, `max-w-xl` (576px).
- Spacing scale: 4, 8, 12, 16, 24, 32, 48 px (Tailwind 1, 2, 3, 4, 6, 8, 12).
- Radius: 12px for cards and the calendar tile, 8px for inputs and buttons, full for badges, avatars and waitlist circles.

```
phone                      desktop (≥768px)
┌──────────────────┐       ┌──────────────────────────────────────────────┐
│ ← All events     │       │ ← All events                                 │
│ ┌──┐ Title       │       │ ┌──┐ Title                                   │
│ │20│ Sun 20 Dec  │       │ │20│ Sun 20 Dec 2026, 19:00 (GMT+7)          │
│ └──┘             │       │ └──┘                                         │
│ ┌──────────────┐ │       │ ┌────────────────────────────┐ ┌──────────┐ │
│ │ 3 seats free │ │       │ │ 3 seats free               │ │ Sign up  │ │
│ │ ▣▣▣▢▢▢       │ │       │ │ ▣▣▣▣▣▣▣▢▢▢                 │ │ name     │ │
│ │ legend       │ │       │ │ - - - - - - - - - - - -    │ │ email    │ │
│ └──────────────┘ │       │ │ ①②                          │ │ [Take a  │ │
│ ┌──────────────┐ │       │ │ legend                     │ │  seat]   │ │
│ │ Sign up      │ │       │ └────────────────────────────┘ └──────────┘ │
│ └──────────────┘ │       │ ┌────────────────────────────┐   (sticky)   │
│ ┌──────────────┐ │       │ │ Going        Waitlist      │              │
│ │ Going / Wait │ │       │ └────────────────────────────┘              │
│ └──────────────┘ │       └──────────────────────────────────────────────┘
└──────────────────┘
```

## Components (shadcn/ui)

Use the shadcn component before writing a custom one. Installed in `src/components/ui`.

| Need | Component |
| --- | --- |
| Actions | `Button` (`default` = primary blue, `outline` = secondary, `destructive` = cancel) |
| Surfaces | `Card` |
| Forms | `Field`, `FieldLabel`, `FieldDescription`, `FieldError` with `Input` |
| Dates and times | `Popover` + `Calendar` for the day (past days disabled, Monday first), `Select` for the time in 15-minute steps; both in the app's zone. Never the browser's `datetime-local` |
| Numbers (seats) | `Input` with `inputMode="numeric"` that drops anything but digits as you type or paste; the server validates again |
| Status | `Badge` (variants below), `Alert` |
| Confirm a destructive action | `AlertDialog` |
| Feedback after an action | `Sonner` toast |
| Loading | `Skeleton` in `loading.tsx` files |

App components in `src/components`: `SeatMap`, `StatusBadge`, `AvailabilityBadge`, `LocaleSwitcher`, `FlashToast`. Event times are always `formatEventTime()` inside `<time dateTime>`.

Everything clickable shows a pointer cursor (`button`, `[role=button]`, options, labels); Tailwind 4 resets buttons to the default arrow, so `globals.css` sets it once.

Status badges, always icon + words, never color alone:
- Confirmed: success, check icon, "You have a seat"
- Waitlisted: queue colors, clock icon, "Waitlist #3"
- Cancelled: muted, "Cancelled"
- Full (event list): queue colors, "Full, 4 waiting"
- Open (event list): blue outline, "3 seats left"

## States every screen must handle

| State | What the user sees |
| --- | --- |
| Loading | Skeleton in the shape of the real content (no spinners on page load) |
| Empty | One sentence that says what to do next, with the button to do it ("No events yet. Create the first one.") |
| Validation error | Message under the field, field gets `aria-invalid`, typed values are kept |
| Business error | `Alert` at the top of the form that says what happened and what to do |
| Pending submit | Button disabled with its verb in progress ("Saving your seat…") |
| Success | The page itself changes (redirect to the private page, or status flips) plus a short toast |
| Event started | Form replaced by a plain note; nothing clickable that would fail |
| Already signed up (this device) | Sign-up card replaced by "You have a seat" / "You are #2 on the waitlist" with a button to the private page. Never offer the form to someone already in. |

## Languages

The interface ships in English and Vietnamese (`messages/en.json`, `messages/vi.json`, next-intl). Rules:

- **Every** user-visible string, including validation errors and emails, comes from the message files. A test fails if the two files do not have the same keys.
- The language is chosen by the `locale` cookie (set by the EN / VI switch in the header), then the browser's `Accept-Language`, then English. URLs do not change with the language, so a link shared by a Vietnamese organizer works for an English-speaking guest, and back.
- The switch labels each option in its own language ("English", "Tiếng Việt") and uses `aria-pressed`.
- Emails go out in the language the person signed up in (stored on the registration), not in whatever language the canceller is using.
- Vietnamese copy is written, not machine-translated: short, plain, "bạn" for the reader, the same verbs as the buttons ("Giữ chỗ" → "Đã giữ chỗ", "Huỷ chỗ của tôi" → "Đã huỷ chỗ của bạn").
- Dates: English `Sun 20 Dec 2026, 19:00 (GMT+7)`, Vietnamese `CN, 20/12/2026, 19:00 (GMT+7)`. Both always show the zone.
- Leave room: Vietnamese strings run about 20–30% longer. Buttons never have a fixed width; check both languages at 390px.

## Writing

- Name things by what people do: "Take a seat", "Join the waitlist", "Cancel my seat", "Leave the waitlist". The button and the toast use the same verb ("Cancel my seat" → "Your seat is cancelled").
- Errors say what happened and how to fix it, without apology: "This email is already signed up for this event. Use the private link we emailed you."
- Times always show the day, date, time and zone (formats in "Languages").
- No filler, no exclamation marks, no emoji.
- "Seat" means a confirmed place; "spot" means a seat *or* a place in the waitlist (used on the private page, which serves both). Never use "spot" for a seat alone.
- The button and its toast share the verb: "Take a seat" → "You have a seat", "Join the waitlist" → "You joined the waitlist", "Create event" → "Event created".

## Accessibility floor

- Every input has a visible label. Its hint or error is linked with `aria-describedby` (set by hand: the installed shadcn `Field` does not do it).
- Visible focus ring (2px seat blue) on everything interactive. shadcn's faint default ring is overridden in `globals.css` for buttons and links. Inputs have no outline or ring: focus shows as the border turning seat blue. Keyboard works for every flow, including the cancel dialog.
- Touch targets at least 44px high on phones.
- Respect `prefers-reduced-motion`: the only motion is the dialog and toast, and both are disabled when reduced motion is set.
- Status is never color alone (icon + text).
