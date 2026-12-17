"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircleIcon } from "lucide-react";
import { signUpAction, type FormState } from "@/app/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function SignUpForm({ eventId, full }: { eventId: string; full: boolean }) {
  const t = useTranslations("signUp");
  const [state, formAction, pending] = useActionState<FormState, FormData>(signUpAction.bind(null, eventId), {});
  const v = state.values ?? {};
  const e = state.errors ?? {};

  return (
    <form action={formAction} noValidate>
      {state.message && (
        <Alert variant="destructive" className="mb-5">
          <AlertCircleIcon />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <FieldGroup className="gap-5">
        <Field data-invalid={!!e.name || undefined}>
          <FieldLabel htmlFor="name">{t("name")}</FieldLabel>
          <Input
            id="name"
            name="name"
            required
            maxLength={80}
            autoComplete="name"
            defaultValue={v.name}
            aria-invalid={!!e.name || undefined}
            aria-describedby={e.name ? "name-error" : "name-hint"}
            className="h-11"
          />
          {e.name ? (
            <FieldError id="name-error">{e.name}</FieldError>
          ) : (
            <FieldDescription id="name-hint">{t("nameHint")}</FieldDescription>
          )}
        </Field>
        <Field data-invalid={!!e.email || undefined}>
          <FieldLabel htmlFor="email">{t("email")}</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            defaultValue={v.email}
            aria-invalid={!!e.email || undefined}
            aria-describedby={e.email ? "email-error" : "email-hint"}
            className="h-11"
          />
          {e.email ? (
            <FieldError id="email-error">{e.email}</FieldError>
          ) : (
            <FieldDescription id="email-hint">{t("emailHint")}</FieldDescription>
          )}
        </Field>
        <Button type="submit" size="lg" disabled={pending} className="h-11 w-full">
          {pending ? t(full ? "joiningWaitlist" : "savingSeat") : t(full ? "joinWaitlist" : "takeSeat")}
        </Button>
      </FieldGroup>
    </form>
  );
}
