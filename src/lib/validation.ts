import { z } from "zod";

export const MAX_CAPACITY = 10_000;

// Messages are keys into messages/<locale>.json ("errors" namespace), so the same schema
// serves English and Vietnamese. Server Actions translate them.
export type ErrorKey =
  | "titleRequired"
  | "titleTooLong"
  | "invalidChar"
  | "startsAtRequired"
  | "startsAtPast"
  | "capacityNumber"
  | "capacityWhole"
  | "capacityMin"
  | "capacityMax"
  | "nameRequired"
  | "nameTooLong"
  | "emailInvalid"
  | "emailTooLong";

const key = (k: ErrorKey) => k;

// Names and titles are shown on public pages and copied into emails sent to any address, so
// they must be one plain line: no control characters (NUL, which Postgres cannot store, and
// line breaks, which would let someone write their own paragraphs into our email) and no
// bidirectional overrides (which can make neighbouring names display reversed).
const UNSAFE_TEXT = /[\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]/u;
const plainLine = (s: string) => !UNSAFE_TEXT.test(s);
const collapseSpaces = (s: string) => s.replace(/ {2,}/g, " ");

export const createEventSchema = z.object({
  title: z
    .string({ error: key("titleRequired") })
    .trim()
    .min(1, key("titleRequired"))
    .max(120, key("titleTooLong"))
    .refine(plainLine, key("invalidChar"))
    .transform(collapseSpaces),
  // The form converts the organizer's local date and time to an ISO string in the browser.
  startsAt: z.iso
    .datetime({ offset: true, error: key("startsAtRequired") })
    .transform((s) => new Date(s))
    .refine((d) => d.getTime() > Date.now(), key("startsAtPast")),
  capacity: z.coerce
    .number({ error: key("capacityNumber") })
    .int(key("capacityWhole"))
    .min(1, key("capacityMin"))
    .max(MAX_CAPACITY, key("capacityMax")),
});

/** Private-link token as it appears in /r/<token>: base64url (or a demo seed token). */
export const tokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

export const signUpSchema = z.object({
  name: z
    .string({ error: key("nameRequired") })
    .trim()
    .min(1, key("nameRequired"))
    .max(80, key("nameTooLong"))
    .refine(plainLine, key("invalidChar"))
    .transform(collapseSpaces),
  email: z
    .string({ error: key("emailInvalid") })
    .trim()
    .max(254, key("emailTooLong"))
    .pipe(z.email(key("emailInvalid"))),
});

export type FieldErrors = Record<string, string>;

/** First error key per field. */
export function fieldErrors(error: z.ZodError): Record<string, ErrorKey> {
  const out: Record<string, ErrorKey> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    out[field] ??= issue.message as ErrorKey;
  }
  return out;
}
