# Seats design system

The design source of truth. Read this before building or changing any screen. If a screen needs something this file does not cover, add it here first, then build it.

## Who and what

- **Product:** sign-ups for small community events (meetups, workshops, game nights), 5 to 200 seats.
- **Attendees** open a link someone shared, usually on a phone. They need to answer one question in a glance: *is there a seat for me?* Then sign up in under 30 seconds.
- **Organizers** create an event once and then share its link. They check who is coming.
- **Primary job of every screen:** make the seat situation obvious, then make the next action obvious.

## The one memorable thing: the seat map

Capacity is drawn as a small hall of seats, not as a progress bar. Taken seats are filled, free seats are outlined, and the people waiting are shown as a numbered line outside the hall. The numbering on the waitlist is real information (it *is* a queue), so it is the only numbered list in the app.

- Up to 120 seats: one dot per seat, in rows of 10 (rows of 8 on narrow screens is not needed; dots shrink).
- Over 120 seats: a single bar split into taken and free, with the numbers next to it. Hundreds of dots stop being readable.
- The map is always paired with the number in words ("3 seats left"), because a picture is not accessible on its own. The map itself is `aria-hidden`.

Everything else stays quiet so the map and the main number carry the page.

## Color

Tokens live in `src/app/globals.css` as shadcn CSS variables. Use the token, never a raw hex in components.

| Token | Hex | Use |
| --- | --- | --- |
| `--foreground` (ink) | `#18233B` | Text, headings |
| `--background` (canvas) | `#F4F6FA` | Page background |
| `--card` (paper) | `#FFFFFF` | Surfaces that hold a form or a list |
| `--primary` (seat blue) | `#2F54EB` | Taken seats, primary buttons, focus ring |
| `--seat-free` | `#CBD3E1` | Outline of a free seat, empty bar |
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
- Event page from 768px: two columns. Left (wider): title, date, seat map, attendee list and waitlist. Right (360px, sticky): the sign-up card. The action stays visible while people scroll the lists.
- Forms (create event): one column, `max-w-xl` (576px).
- Spacing scale: 4, 8, 12, 16, 24, 32, 48 px (Tailwind 1, 2, 3, 4, 6, 8, 12).
- Radius: 12px for cards, 8px for inputs and buttons, full for seat dots and badges. Hierarchy by radius, not one radius on everything.

```
phone                      desktop (≥768px)
┌──────────────────┐       ┌───────────────────────────┬────────────┐
│ ← All events     │       │ ← All events              │            │
│ Title            │       │ Title                     │ ┌────────┐ │
│ Sat 20 Dec, 19:00│       │ Sat 20 Dec, 19:00         │ │ Sign up│ │
│ 3 seats left     │       │ 3 seats left of 20        │ │ name   │ │
│ ●●●●●●●○○○       │       │ ●●●●●●●●●● ●●●●●●●○○○      │ │ email  │ │
│ ┌──────────────┐ │       │                           │ │ [Take  │ │
│ │ Sign up form │ │       │ Attendees     Waitlist    │ │  seat] │ │
│ └──────────────┘ │       │ …             1 …         │ └────────┘ │
│ Attendees        │       │               2 …         │  (sticky)  │
│ Waitlist         │       └───────────────────────────┴────────────┘
└──────────────────┘
```

## Components (shadcn/ui)

Use the shadcn component before writing a custom one. Installed in `src/components/ui`.

| Need | Component |
| --- | --- |
| Actions | `Button` (`default` = primary blue, `outline` = secondary, `destructive` = cancel) |
| Surfaces | `Card` |
| Forms | `Field`, `FieldLabel`, `FieldDescription`, `FieldError` with `Input` |
| Status | `Badge` (variants below), `Alert` |
| Confirm a destructive action | `AlertDialog` |
| Feedback after an action | `Sonner` toast |
| Loading | `Skeleton` in `loading.tsx` files |

App components in `src/components`: `SeatMap`, `StatusBadge`, `AvailabilityBadge`, `LocaleSwitcher`, `FlashToast`. Event times are always `formatEventTime()` inside `<time dateTime>`.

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
- Visible focus ring (2px seat blue) on everything interactive. shadcn's faint default ring is overridden in `globals.css` for buttons, inputs and links. Keyboard works for every flow, including the cancel dialog.
- Touch targets at least 44px high on phones.
- Respect `prefers-reduced-motion`: the only motion is the dialog and toast, and both are disabled when reduced motion is set.
- Status is never color alone (icon + text).
