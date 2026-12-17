"use client";

import { useActionState } from "react";
import { signUpAction, type FormState } from "@/app/actions";

export function SignUpForm({ eventId, full }: { eventId: string; full: boolean }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(signUpAction.bind(null, eventId), {});

  return (
    <form action={formAction} className="card space-y-4" noValidate>
      <h2 className="text-lg font-semibold">{full ? "Join the waitlist" : "Sign up"}</h2>
      {full && (
        <p className="text-sm text-neutral-600">
          The event is full. Join the waitlist: if someone cancels, the first person in line gets the seat automatically.
        </p>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium">Name</span>
        <input name="name" required maxLength={80} autoComplete="name" className="input" defaultValue={state.values?.name} />
        {state.errors?.name && <span className="block text-sm text-red-700" role="alert">{state.errors.name}</span>}
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Email</span>
        <input name="email" type="email" required maxLength={254} autoComplete="email" className="input" defaultValue={state.values?.email} />
        {state.errors?.email && <span className="block text-sm text-red-700" role="alert">{state.errors.email}</span>}
        <span className="block text-xs text-neutral-500">Not shown on the event page. We send your private link here.</span>
      </label>
      {state.message && <p className="text-sm text-red-700" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : full ? "Join the waitlist" : "Sign up"}
      </button>
    </form>
  );
}
