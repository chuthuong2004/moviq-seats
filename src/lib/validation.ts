import { z } from "zod";

export const MAX_CAPACITY = 10_000;

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120, "Title is too long (max 120)"),
  // The form converts the organizer's local date and time to an ISO string in the browser.
  startsAt: z.iso
    .datetime({ offset: true, error: "Pick a date and time" })
    .transform((s) => new Date(s))
    .refine((d) => d.getTime() > Date.now(), "The event must start in the future"),
  capacity: z.coerce
    .number({ error: "Capacity must be a number" })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(MAX_CAPACITY, `Capacity can be at most ${MAX_CAPACITY}`),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long (max 80)"),
  email: z.string().trim().max(254, "Email is too long").pipe(z.email("Enter a valid email")),
});

export type FieldErrors = Record<string, string>;

/** First message per field, for showing next to each input. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
