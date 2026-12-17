import Link from "next/link";
import { CreateEventForm } from "./create-event-form";

export default function NewEventPage() {
  return (
    <main className="space-y-6">
      <Link href="/" className="text-sm text-neutral-600 hover:underline">
        ← All events
      </Link>
      <h1 className="text-2xl font-semibold">Create an event</h1>
      <CreateEventForm />
    </main>
  );
}
