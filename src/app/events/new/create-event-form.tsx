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
import { formatEventTime } from "@/lib/format";

function toIso(local: string | undefined) {
  if (!local) return "";
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export function CreateEventForm() {
  const t = useTranslations("newEvent");
  const locale = useLocale() as Locale;
  const [state, formAction, pending] = useActionState<FormState, FormData>(createEventAction, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};
  // <input type="datetime-local"> has no time zone: the browser reads it in the organizer's own
  // zone. Convert to an exact instant here so the server never guesses (spec A8), and show the
  // result in the app's zone so an organizer elsewhere sees what attendees will see.
  const [startsAtIso, setStartsAtIso] = useState(() => toIso(v.startsAtLocal));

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
          <FieldLabel htmlFor="startsAtLocal">{t("startsAt")}</FieldLabel>
          <Input
            id="startsAtLocal"
            type="datetime-local"
            name="startsAtLocal"
            required
            defaultValue={v.startsAtLocal}
            aria-invalid={!!e.startsAt || undefined}
            aria-describedby={e.startsAt ? "startsAt-error" : "startsAt-hint"}
            className="h-11 w-fit"
            onChange={(ev) => setStartsAtIso(toIso(ev.target.value))}
          />
          <input type="hidden" name="startsAt" value={startsAtIso} />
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
            type="number"
            inputMode="numeric"
            min={1}
            max={10000}
            step={1}
            required
            defaultValue={v.capacity ?? 20}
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
