"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircleIcon } from "lucide-react";
import { createEventAction, type FormState } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formatEventTime, zonedDateTime } from "@/lib/format";
import { StartsAtPicker } from "./starts-at-picker";

export function CreateEventForm() {
  const t = useTranslations("newEvent");
  const locale = useLocale() as Locale;
  const [state, formAction, pending] = useActionState<FormState, FormData>(createEventAction, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};
  // The picker works in the app's zone, so the organizer types the time attendees will see, and
  // submits an exact instant so the server never guesses (spec A8).
  const [startsAtIso, setStartsAtIso] = useState(() => {
    const [day, time] = (v.startsAtLocal ?? "").split("T");
    return day && time ? (zonedDateTime(day, time)?.toISOString() ?? "") : "";
  });
  // Digits only: letters, signs and decimals cannot be typed or pasted. The server validates again.
  const [capacity, setCapacity] = useState(String(v.capacity ?? 20));

  return (
    <form action={formAction} noValidate>
      {state.message && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircleIcon />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <FieldGroup>
        <Field data-invalid={!!e.title || undefined}>
          <FieldLabel htmlFor="title">{t("name")}</FieldLabel>
          <Input
            id="title"
            name="title"
            required
            maxLength={120}
            placeholder={t("namePlaceholder")}
            defaultValue={v.title}
            aria-invalid={!!e.title || undefined}
            aria-describedby={e.title ? "title-error" : undefined}
            className="h-11"
          />
          {e.title && <FieldError id="title-error">{e.title}</FieldError>}
        </Field>

        <Field data-invalid={!!e.startsAt || undefined}>
          <FieldLabel htmlFor="startsAtDate">{t("startsAt")}</FieldLabel>
          <StartsAtPicker
            defaultLocal={v.startsAtLocal}
            invalid={!!e.startsAt}
            describedBy={e.startsAt ? "startsAt-error" : "startsAt-hint"}
            onChange={setStartsAtIso}
          />
          {e.startsAt ? (
            <FieldError id="startsAt-error">{e.startsAt}</FieldError>
          ) : (
            <FieldDescription id="startsAt-hint" aria-live="polite">
              {startsAtIso
                ? t("startsAtPreview", { when: formatEventTime(new Date(startsAtIso), locale) })
                : t("startsAtHint", { zone: t("zone") })}
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!e.capacity || undefined}>
          <FieldLabel htmlFor="capacity">{t("capacity")}</FieldLabel>
          <Input
            id="capacity"
            name="capacity"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={5}
            required
            value={capacity}
            onChange={(ev) => setCapacity(ev.target.value.replace(/\D/g, "").slice(0, 5))}
            aria-invalid={!!e.capacity || undefined}
            aria-describedby={e.capacity ? "capacity-error" : "capacity-hint"}
            className="h-11 w-32"
          />
          {e.capacity ? (
            <FieldError id="capacity-error">{e.capacity}</FieldError>
          ) : (
            <FieldDescription id="capacity-hint">{t("capacityHint")}</FieldDescription>
          )}
        </Field>

        <Button type="submit" size="lg" disabled={pending} className="h-11 w-full sm:w-fit">
          {pending ? t("pending") : t("submit")}
        </Button>
      </FieldGroup>
    </form>
  );
}
