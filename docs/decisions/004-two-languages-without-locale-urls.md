# ADR 004: English and Vietnamese, chosen by cookie, without locale URLs

**Status:** accepted

## Context

The client team works in Vietnam and the people signing up are likely to be a mix of Vietnamese and English speakers. One event link is shared in a group chat and opened by everyone in it. The private link in an email must keep working whatever language the person uses later.

## Decision

- next-intl with message files `messages/en.json` and `messages/vi.json`. No locale segment in the URL (`/events/…`, not `/vi/events/…`).
- The language comes from the `locale` cookie (set by the EN / VI switch), then `Accept-Language`, then English (`src/i18n/request.ts`).
- Zod schemas return message **keys**; Server Actions translate them. The rules in `validation.ts` stay language-free and testable.
- The registration stores the language the person signed up in (`registrations.locale`). The promotion email uses that, because it is triggered by someone else's cancel, possibly in the other language.
- Dates are formatted per language with `Intl.DateTimeFormat`, always in the app time zone (spec A8).

## Options not taken

- **Locale in the URL** (`/vi/...`, next-intl routing + middleware): better for SEO and for linking to a specific language. This app's pages are private-ish and not meant for search, and a shared link would open in the sharer's language instead of the reader's. More routing for no user benefit here.
- **Translate in the browser only:** server-rendered pages, errors from Server Actions and emails would stay English.
- **Machine translation:** cheap, but the Vietnamese reads stiff and gets terms wrong ("waitlist" has a natural Vietnamese phrase, "danh sách chờ"). Strings were written by hand and checked in the UI at 390px.

## Consequences

- Pages read cookies, so they render per request. They already did (`connection()`), so nothing changes for caching.
- Adding a string means adding it to both files; `tests/i18n.test.ts` fails if the keys differ.
- A third language is a new JSON file plus one entry in `src/i18n/config.ts`.
