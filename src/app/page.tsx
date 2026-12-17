import Link from "next/link";
import { connection } from "next/server";
import { ChevronRightIcon, ClockIcon, PlusIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DateTile } from "@/components/date-tile";
import { SeatBar } from "@/components/seat-map";
import { AvailabilityBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { dateParts, formatEventTime } from "@/lib/format";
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
        <ul className="grid gap-4 md:grid-cols-2">
          {events.map((e) => {
            const p = dateParts(e.startsAt, locale);
            return (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}`}
                  className="group flex h-full flex-col gap-5 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40"
                >
                  <div className="flex gap-4">
                    <DateTile date={e.startsAt} locale={locale} />
                    <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                      <p className="line-clamp-2 text-lg leading-snug font-semibold group-hover:text-primary">
                        {e.title}
                      </p>
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <ClockIcon className="size-3.5 shrink-0" />
                        <time dateTime={e.startsAt.toISOString()} title={formatEventTime(e.startsAt, locale)}>
                          {p.time} ({p.zone})
                        </time>
                      </p>
                    </div>
                    <ChevronRightIcon className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-auto space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <AvailabilityBadge capacity={e.capacity} confirmed={e.confirmedCount} waiting={e.waitlistCount} />
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {e.confirmedCount}/{t("seatsTotal", { count: e.capacity })}
                      </span>
                    </div>
                    <SeatBar capacity={e.capacity} taken={e.confirmedCount} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
