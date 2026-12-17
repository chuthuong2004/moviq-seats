import Link from "next/link";
import { connection } from "next/server";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { listUpcomingEvents } from "@/lib/seats";

export default async function Home() {
  await connection();
  const events = await listUpcomingEvents(getPool());

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Upcoming events</h1>
        <Link href="/events/new" className="btn-primary">
          Create event
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="text-neutral-600">No upcoming events yet. Create the first one.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {events.map((e) => {
            const left = Math.max(e.capacity - e.confirmedCount, 0);
            return (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-neutral-50">
                  <div>
                    <p className="font-medium">{e.title}</p>
                    <p className="text-sm text-neutral-600">{formatEventTime(e.startsAt)}</p>
                  </div>
                  <span className={left > 0 ? "badge-green" : "badge-amber"}>
                    {left > 0 ? `${left} of ${e.capacity} seats left` : `Full · ${e.waitlistCount} waiting`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
