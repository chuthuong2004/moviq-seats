import Link from "next/link";
import { connection } from "next/server";
import { PlusIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { SeatMap } from "@/components/seat-map";
import { AvailabilityBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { listUpcomingEvents } from "@/lib/seats";

export default async function Home() {
  await connection();
  const [events, t, tc, locale] = await Promise.all([
    listUpcomingEvents(getPool()),
    getTranslations("home"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
  ]);

  return (
    <main className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-4xl">{t("title")}</h1>
          <p className="text-muted-foreground">{t("lead")}</p>
        </div>
        <Button asChild size="lg" className="h-11">
          <Link href="/events/new">
            <PlusIcon data-icon="inline-start" />
            {tc("createEvent")}
          </Link>
        </Button>
      </div>

      {events.length === 0 ? (
        <Card className="items-start gap-3 p-8">
          <h2 className="text-xl">{t("emptyTitle")}</h2>
          <p className="text-muted-foreground">{t("emptyBody")}</p>
          <Button asChild variant="outline">
            <Link href="/events/new">{tc("createEvent")}</Link>
          </Button>
        </Card>
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {events.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}`}
                  className="grid gap-3 p-5 transition-colors hover:bg-muted/60 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-lg font-semibold">{e.title}</p>
                    <p className="text-sm text-muted-foreground">
                      <time dateTime={e.startsAt.toISOString()}>{formatEventTime(e.startsAt, locale)}</time>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:w-56 sm:flex-col sm:items-end">
                    <AvailabilityBadge capacity={e.capacity} confirmed={e.confirmedCount} waiting={e.waitlistCount} />
                    <SeatMap size="sm" capacity={e.capacity} taken={e.confirmedCount} className="max-w-40" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </main>
  );
}
