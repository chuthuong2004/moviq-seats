"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { isLocale, LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { addMySpot, MY_SPOTS_COOKIE, mySpotsCookieOptions } from "@/lib/my-spots";
import { notifyPromoted, sendSignUpEmail } from "@/lib/mailer";
import { clientIp, CREATE_EVENT_LIMIT, hit, SIGN_UP_LIMIT } from "@/lib/rate-limit";
import { cancel, createEvent, getRegistration, signUp } from "@/lib/seats";
import {
  createEventSchema,
  fieldErrors,
  MAX_CAPACITY,
  signUpSchema,
  tokenSchema,
  type FieldErrors,
} from "@/lib/validation";

// `values` echoes what the user typed: React resets a form after its action runs, and the
// inputs use these as defaultValue so a validation error does not wipe the form.
export type FormState = { errors?: FieldErrors; message?: string; values?: Record<string, string> };

function echo(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}

async function translator() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: "errors" });
  const translateFields = (errors: Record<string, string>): FieldErrors =>
    Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(key, { max: MAX_CAPACITY })]));
  return { locale, t, translateFields };
}

export async function createEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t, translateFields } = await translator();
  const values = echo(formData, ["title", "startsAtLocal", "capacity"]);
  const parsed = createEventSchema.safeParse({
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    capacity: formData.get("capacity"),
  });
  if (!parsed.success) return { errors: translateFields(fieldErrors(parsed.error)), values };
  if (!(await hit(getPool(), CREATE_EVENT_LIMIT, clientIp(await headers())))) {
    return { message: t("tooManyEvents"), values };
  }

  const id = await createEvent(getPool(), parsed.data);
  revalidatePath("/");
  redirect(`/events/${id}?created=1`);
}

export async function signUpAction(eventId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { locale, t, translateFields } = await translator();
  const values = echo(formData, ["name", "email"]);
  const parsed = signUpSchema.safeParse({ name: formData.get("name"), email: formData.get("email") });
  if (!parsed.success) return { errors: translateFields(fieldErrors(parsed.error)), values };
  if (!(await hit(getPool(), SIGN_UP_LIMIT, clientIp(await headers())))) {
    return { message: t("tooManySignUps"), values };
  }

  const result = await signUp(getPool(), { eventId, ...parsed.data, locale });
  if (!result.ok) {
    const messages = {
      not_found: "eventNotFound",
      closed: "signUpClosed",
      already_registered: "alreadyRegistered",
    } as const;
    return { message: t(messages[result.reason]), values };
  }

  // After the commit and after the response (docs/decisions/003): SMTP can never block the
  // redirect to the private link, and a mail failure cannot undo the sign-up.
  const mail = { ...parsed.data, eventId, locale, ...result };
  after(() => sendSignUpEmail(mail));
  // Remember the spot on this device so the event page shows it instead of the form again.
  const jar = await cookies();
  jar.set(MY_SPOTS_COOKIE, addMySpot(jar.get(MY_SPOTS_COOKIE)?.value, eventId, result.token), mySpotsCookieOptions);
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/");
  redirect(`/r/${result.token}?new=1`);
}

export async function cancelAction(token: unknown): Promise<FormState> {
  const { t } = await translator();
  // Server Action arguments come from the client like any form field: check before use.
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return { message: t("linkInvalid") };
  const result = await cancel(getPool(), parsed.data);
  if (!result.ok) {
    const messages = {
      not_found: "linkInvalid",
      closed: "cancelClosed",
      already_cancelled: "alreadyCancelled",
    } as const;
    return { message: t(messages[result.reason]) };
  }

  after(() => notifyPromoted(result.eventId, result.promoted));
  revalidatePath(`/events/${result.eventId}`);
  revalidatePath("/");
  revalidatePath(`/r/${parsed.data}`);
  return {};
}

/** Remembers the visitor's language choice for a year. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/", "layout");
}

/**
 * Called when someone opens their private page: remembers the spot on this device, so the
 * event page shows "You are #2 on the waitlist" instead of the form (also after opening the
 * link from an email on a new device).
 */
export async function rememberSpotAction(token: unknown): Promise<void> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return;
  const reg = await getRegistration(getPool(), parsed.data);
  if (!reg || reg.status === "cancelled") return;
  const jar = await cookies();
  const current = jar.get(MY_SPOTS_COOKIE)?.value;
  const next = addMySpot(current, reg.eventId, parsed.data);
  if (next !== current) jar.set(MY_SPOTS_COOKIE, next, mySpotsCookieOptions);
}
