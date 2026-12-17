import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { getEvent } from "@/lib/seats";
import { SignUpForm } from "./sign-up-form";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const event = await getEvent(getPool(), id);
  if (!event) notFound();

  const seatsLeft = Math.max(event.capacity - event.confirmedCount, 0);

  return (
    <main className="space-y-6">
      <Link href="/" className="text-sm text-neutral-600 hover:underline">
        ← All events
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{event.title}</h1>
        <p className="text-neutral-700">{formatEventTime(event.startsAt)}</p>
      </header>

      <section className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Seats left" value={seatsLeft} />
        <Stat label="Capacity" value={event.capacity} />
        <Stat label="On waitlist" value={event.waitlistCount} />
      </section>

      {event.started ? (
        <p className="card text-neutral-700">This event has started. Sign-ups and cancellations are closed.</p>
      ) : (
        <SignUpForm eventId={event.id} full={seatsLeft === 0} />
      )}

      <section className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <h2 className="font-semibold">
            Attendees ({event.attendees.length}/{event.capacity})
          </h2>
          {event.attendees.length === 0 ? (
            <p className="text-sm text-neutral-500">No one yet.</p>
          ) : (
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {event.attendees.map((a, i) => (
                <li key={i}>{a.name}</li>
              ))}
            </ol>
          )}
        </div>
        <div className="space-y-2">
          <h2 className="font-semibold">Waitlist ({event.waitlist.length})</h2>
          {event.waitlist.length === 0 ? (
            <p className="text-sm text-neutral-500">Empty.</p>
          ) : (
            <ol className="space-y-1 text-sm">
              {event.waitlist.map((w) => (
                <li key={w.position}>
                  <span className="mr-2 inline-block w-6 text-right text-neutral-500">#{w.position}</span>
                  {w.name}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card py-3">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-neutral-600">{label}</p>
    </div>
  );
}
