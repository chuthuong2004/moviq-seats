import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { getRegistration } from "@/lib/seats";
import { CancelButton } from "./cancel-button";

// The token in this URL is the only key to the registration: keep it out of search engines
// and out of the Referer header when the attendee follows a link.
export const metadata: Metadata = {
  title: "Your spot · Seats",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function RegistrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  await connection();
  const { token } = await params;
  const { new: isNew } = await searchParams;
  const reg = await getRegistration(getPool(), token);
  if (!reg) notFound();

  return (
    <main className="space-y-6">
      {isNew && reg.status !== "cancelled" && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <p className="font-medium">Save this page&apos;s link.</p>
          <p>It is your private link to check or cancel your spot. We also emailed it to {reg.email}.</p>
        </div>
      )}

      <header className="space-y-1">
        <p className="text-sm text-neutral-600">Hi {reg.name}, your spot for</p>
        <h1 className="text-2xl font-semibold">
          <Link href={`/events/${reg.eventId}`} className="hover:underline">
            {reg.eventTitle}
          </Link>
        </h1>
        <p className="text-neutral-700">{formatEventTime(reg.startsAt)}</p>
      </header>

      <section className="card space-y-4">
        {reg.status === "confirmed" && <p className="badge-green inline-block">Confirmed: you have a seat</p>}
        {reg.status === "waitlisted" && (
          <div className="space-y-1">
            <p className="badge-amber inline-block">Waitlist position #{reg.position}</p>
            <p className="text-sm text-neutral-600">
              If someone cancels, the first person on the waitlist gets the seat automatically, and we email you.
            </p>
          </div>
        )}
        {reg.status === "cancelled" && <p className="badge-gray inline-block">Cancelled</p>}

        {reg.status !== "cancelled" &&
          (reg.started ? (
            <p className="text-sm text-neutral-600">The event has started, so this spot can no longer be cancelled.</p>
          ) : (
            <CancelButton token={token} label={reg.status === "confirmed" ? "Cancel my seat" : "Leave the waitlist"} />
          ))}
      </section>
    </main>
  );
}
