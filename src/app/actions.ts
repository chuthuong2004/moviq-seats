"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/db";
import { notifyPromoted, sendSignUpEmail } from "@/lib/mailer";
import { cancel, createEvent, signUp } from "@/lib/seats";
import { createEventSchema, fieldErrors, signUpSchema, type FieldErrors } from "@/lib/validation";

// `values` echoes what the user typed: React resets a form after its action runs, and the
// inputs use these as defaultValue so a validation error does not wipe the form.
export type FormState = { errors?: FieldErrors; message?: string; values?: Record<string, string> };

function echo(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}

export async function createEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = createEventSchema.safeParse({
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    capacity: formData.get("capacity"),
  });
  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error), values: echo(formData, ["title", "startsAtLocal", "capacity"]) };
  }

  const id = await createEvent(getPool(), parsed.data);
  revalidatePath("/");
  redirect(`/events/${id}`);
}

export async function signUpAction(eventId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({ name: formData.get("name"), email: formData.get("email") });
  const values = echo(formData, ["name", "email"]);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const result = await signUp(getPool(), { eventId, ...parsed.data });
  if (!result.ok) {
    const messages = {
      not_found: "This event does not exist.",
      closed: "Sign-ups are closed: this event has already started.",
      already_registered:
        "This email is already signed up for this event. Use the private link from your sign-up to see or cancel it.",
    } as const;
    return { message: messages[result.reason], values };
  }

  // After the commit, never inside the transaction. A mail failure must not undo a sign-up.
  await sendSignUpEmail({ ...parsed.data, eventId, ...result });
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/");
  redirect(`/r/${result.token}?new=1`);
}

export async function cancelAction(token: string): Promise<FormState> {
  const result = await cancel(getPool(), token);
  if (!result.ok) {
    const messages = {
      not_found: "This link is not valid.",
      closed: "This event has already started, so the spot can no longer be cancelled.",
      already_cancelled: "This spot was already cancelled.",
    } as const;
    return { message: messages[result.reason] };
  }

  await notifyPromoted(result.eventId, result.promoted);
  revalidatePath(`/events/${result.eventId}`);
  revalidatePath("/");
  revalidatePath(`/r/${token}`);
  return {};
}
