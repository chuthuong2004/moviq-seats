"use client";

import { useActionState, useState } from "react";
import { createEventAction, type FormState } from "@/app/actions";
import { APP_TIMEZONE } from "@/lib/format";

export function CreateEventForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createEventAction, {});
  // <input type="datetime-local"> has no time zone. Convert the organizer's local time to an
  // ISO string with an offset here, so the server never has to guess the zone.
  const [startsAtIso, setStartsAtIso] = useState("");
  const v = state.values ?? {};

  return (
    <form action={formAction} className="card space-y-4" noValidate>
      <Field label="Title" error={state.errors?.title}>
        <input
          name="title"
          required
          maxLength={120}
          className="input"
          placeholder="Friday board game night"
          defaultValue={v.title}
        />
      </Field>

      <Field label="Date and time" error={state.errors?.startsAt} hint={`Shown to attendees in ${APP_TIMEZONE} time.`}>
        <input
          type="datetime-local"
          name="startsAtLocal"
          required
          defaultValue={v.startsAtLocal}
          className="input"
          onChange={(e) => setStartsAtIso(e.target.value ? new Date(e.target.value).toISOString() : "")}
        />
        <input type="hidden" name="startsAt" value={startsAtIso} />
      </Field>

      <Field label="Capacity" error={state.errors?.capacity}>
        <input name="capacity" type="number" min={1} max={10000} step={1} required className="input w-32" defaultValue={v.capacity ?? 20} />
      </Field>

      {state.message && <p className="text-sm text-red-700" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Creating…" : "Create event"}
      </button>
    </form>
  );
}

function Field(props: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{props.label}</span>
      {props.children}
      {props.hint && !props.error && <span className="block text-xs text-neutral-500">{props.hint}</span>}
      {props.error && (
        <span className="block text-sm text-red-700" role="alert">
          {props.error}
        </span>
      )}
    </label>
  );
}
