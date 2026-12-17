import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeftIcon, CalendarIcon, LockIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { FlashToast } from "@/components/flash-toast";
import { SeatMap } from "@/components/seat-map";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { getEvent } from "@/lib/seats";
import { SignUpForm } from "./sign-up-form";

type Props = { params: Promise<{ id: string }>; searchParams?: Promise<{ created?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(getPool(), id);
  if (event) return { title: event.title };
  const t = await getTranslations("meta");
  return { title: t("eventNotFound") };
}

export default async function EventPage({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  const { created } = (await searchParams) ?? {};
  const [event, t, tc, tn, locale] = await Promise.all([
    getEvent(getPool(), id),
    getTranslations("event"),
    getTranslations("common"),
    getTranslations("newEvent"),
    getLocale() as Promise<Locale>,
  ]);
  if (!event) notFound();

  const seatsLeft = Math.max(event.capacity - event.confirmedCount, 0);
  const full = seatsLeft === 0;

  return (
    <main className="space-y-6">
      {created && <FlashToast message={tn("createdToast")} />}
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {tc("allEvents")}
      </Link>

      <div className="grid gap-8 md:grid-cols-[1fr_360px] md:items-start">
        <div className="min-w-0 space-y-8">
          <header className="space-y-3">
            <h1 className="text-4xl text-balance">{event.title}</h1>
            <p className="flex items-center gap-2 text-muted-foreground">
              <CalendarIcon className="size-4 shrink-0" />
              <time dateTime={event.startsAt.toISOString()}>{formatEventTime(event.startsAt, locale)}</time>
            </p>
          </header>

          <section aria-labelledby="seats-heading" className="space-y-4">
            <h2 id="seats-heading" className="sr-only">
              {t("seats")}
            </h2>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className={
                  full
                    ? "text-5xl font-bold tracking-tight text-queue"
                    : "text-5xl font-bold tracking-tight text-primary"
                }
              >
                <span className="tabular-nums">{full ? t("full") : seatsLeft}</span>
              </span>
              <span className="text-lg text-muted-foreground">
                {full
                  ? event.waitlistCount
                    ? t("allTakenWaiting", { capacity: event.capacity, waiting: event.waitlistCount })
                    : t("allTaken", { capacity: event.capacity })
                  : t("leftOf", { count: seatsLeft, capacity: event.capacity })}
              </span>
            </p>
            <SeatMap capacity={event.capacity} taken={event.confirmedCount} waiting={event.waitlistCount} />
          </section>

          <div className="grid gap-8 sm:grid-cols-2">
            <section aria-labelledby="attendees-heading" className="space-y-3">
              <h2 id="attendees-heading" className="text-xl">
                {t("going")}{" "}
                <span className="text-base font-normal text-muted-foreground tabular-nums">
                  {event.attendees.length}
                </span>
              </h2>
              {event.attendees.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("nobodyGoing")}</p>
              ) : (
                <ul className="space-y-2">
                  {event.attendees.map((a, i) => (
                    <li key={i} className="flex items-center gap-3 text-sm">
                      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-primary" />
                      {a.name}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="waitlist-heading" className="space-y-3">
              <h2 id="waitlist-heading" className="text-xl">
                {t("waitlist")}{" "}
                <span className="text-base font-normal text-muted-foreground tabular-nums">
                  {event.waitlist.length}
                </span>
              </h2>
              {event.waitlist.length === 0 ? (
                <p className="text-sm text-muted-foreground">{full ? t("nobodyWaitingFull") : t("nobodyWaiting")}</p>
              ) : (
                <ol className="space-y-2">
                  {event.waitlist.map((w) => (
                    <li key={w.position} className="flex items-center gap-3 text-sm">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-queue-soft text-xs font-semibold text-queue tabular-nums">
                        {w.position}
                      </span>
                      {w.name}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>

        <aside className="md:sticky md:top-6">
          {event.started ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <LockIcon className="size-4" />
                  {t("closedTitle")}
                </CardTitle>
                <CardDescription>{t("closedBody")}</CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-bold tracking-tight">
                  {full ? t("joinWaitlist") : t("takeSeat")}
                </CardTitle>
                <CardDescription>
                  {full ? t("fullHint", { position: event.waitlistCount + 1 }) : t("openHint")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SignUpForm eventId={event.id} full={full} />
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </main>
  );
}
