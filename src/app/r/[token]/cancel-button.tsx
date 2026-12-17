"use client";

import { useActionState, useState } from "react";
import { cancelAction, type FormState } from "@/app/actions";

export function CancelButton({ token, label }: { token: string; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<FormState>(() => cancelAction(token), {});

  if (!confirming) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>
        {label}
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <p className="text-sm">Are you sure? This cannot be undone: if you sign up again, you go to the end of the line.</p>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-danger">
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} disabled={pending}>
          Keep my spot
        </button>
      </div>
      {state.message && (
        <p className="text-sm text-red-700" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
