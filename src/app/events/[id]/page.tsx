import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ClockIcon, LockIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DateTile } from "@/components/date-tile";
import { FlashToast } from "@/components/flash-toast";
import { PersonAvatar } from "@/components/person-avatar";
import { SeatLegend, SeatMap } from "@/components/seat-map";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { MY_SPOTS_COOKIE, parseMySpots } from "@/lib/my-spots";
import { getEvent, getRegistration } from "@/lib/seats";
import { SignUpForm } from "./sign-up-form";

type Props = { params: Promise<{ id: string }>; searchParams?: Promise<{ created?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(getPool(), id);
  if (event) return { title: event.title };
  const t = await getTranslations("meta");
  return { title: t("eventNotFound") };
}

/** The visitor's own active spot for this event, if they signed up on this device. */
async function mySpot(eventId: string) {
  const token = parseMySpots((await cookies()).get(MY_SPOTS_COOKIE)?.value).get(eventId);
  if (!token) return null;
  const reg = await getRegistration(getPool(), token);
  if (!reg || reg.eventId !== eventId || reg.status === "cancelled") return null;
  return { token, reg };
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
  const mine = await mySpot(event.id);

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

      <header className="flex items-start gap-5">
        <DateTile date={event.startsAt} locale={locale} size="lg" />
        <div className="min-w-0 space-y-2 pt-1">
          <h1 className="text-3xl text-balance sm:text-4xl">{event.title}</h1>
          <p className="flex items-center gap-2 text-muted-foreground">
            <ClockIcon className="size-4 shrink-0" />
            <time dateTime={event.startsAt.toISOString()}>{formatEventTime(event.startsAt, locale)}</time>
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-[1fr_360px] md:items-start">
        {/* On phones the sign-up card comes right after the seat map (order-2), before the lists. */}
        <div className="contents md:block md:min-w-0 md:space-y-6">
          <Card className="order-1">
            <CardContent className="space-y-6">
              <section aria-labelledby="seats-heading" className="space-y-1">
                <h2 id="seats-heading" className="sr-only">
                  {t("seats")}
                </h2>
                <p className="flex flex-wrap items-baseline gap-x-2.5">
                  {full ? (
                    <span className="text-4xl font-bold tracking-tight text-queue">{t("full")}</span>
                  ) : (
                    <>
                      <span className="text-4xl font-bold tracking-tight text-primary tabular-nums">{seatsLeft}</span>
                      <span className="text-lg font-medium">{t("freeSeats", { count: seatsLeft })}</span>
                    </>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("takenOf", { taken: event.confirmedCount, capacity: event.capacity })},{" "}
                  {t("waitingCount", { count: event.waitlistCount })}
                </p>
              </section>
              <SeatMap capacity={event.capacity} taken={event.confirmedCount} waiting={event.waitlistCount} />
              <SeatLegend
                labels={{ taken: t("legendTaken"), free: t("legendFree"), waiting: t("legendWaiting") }}
                taken={event.confirmedCount}
                free={seatsLeft}
                waiting={event.waitlistCount}
              />
            </CardContent>
          </Card>

          <Card className="order-3">
            <CardContent className="grid gap-8 sm:grid-cols-2">
              <section aria-labelledby="attendees-heading" className="space-y-3">
                <h2 id="attendees-heading" className="text-lg">
                  {t("going")}{" "}
                  <span className="text-base font-normal text-muted-foreground tabular-nums">
                    {event.attendees.length}
                  </span>
                </h2>
                {event.attendees.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("nobodyGoing")}</p>
                ) : (
                  <ul className="space-y-2.5">
                    {event.attendees.map((a, i) => (
                      <li key={i} className="flex items-center gap-3 text-sm">
                        <PersonAvatar name={a.name} />
                        <span className="truncate">{a.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-labelledby="waitlist-heading" className="space-y-3">
                <h2 id="waitlist-heading" className="text-lg">
                  {t("waitlist")}{" "}
                  <span className="text-base font-normal text-muted-foreground tabular-nums">
                    {event.waitlist.length}
                  </span>
                </h2>
                {event.waitlist.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{full ? t("nobodyWaitingFull") : t("nobodyWaiting")}</p>
                ) : (
                  <ol className="space-y-2.5">
                    {event.waitlist.map((w) => (
                      <li key={w.position} className="flex items-center gap-3 text-sm">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-queue-soft text-xs font-semibold text-queue ring-1 ring-queue/25 tabular-nums">
                          {w.position}
                        </span>
                        <span className="truncate">{w.name}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </CardContent>
          </Card>
        </div>

        <aside className="order-2 md:sticky md:top-6 md:order-none">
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
          ) : mine ? (
            <Card className={mine.reg.status === "confirmed" ? "border-success/30" : "border-queue/30"}>
              <CardHeader className="space-y-2">
                <span
                  aria-hidden="true"
                  className={
                    mine.reg.status === "confirmed"
                      ? "flex size-10 items-center justify-center rounded-full bg-success-soft text-success"
                      : "flex size-10 items-center justify-center rounded-full bg-queue-soft text-queue"
                  }
                >
                  {mine.reg.status === "confirmed" ? (
                    <CheckIcon className="size-5" />
                  ) : (
                    <ClockIcon className="size-5" />
                  )}
                </span>
                <CardTitle className="text-xl font-bold tracking-tight">
                  {mine.reg.status === "confirmed"
                    ? t("mineConfirmedTitle")
                    : t("mineWaitlistedTitle", { position: mine.reg.position ?? 0 })}
                </CardTitle>
                <CardDescription>
                  {mine.reg.status === "confirmed"
                    ? t("mineConfirmedBody", { name: mine.reg.name })
                    : t("mineWaitlistedBody", { name: mine.reg.name })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="lg" variant="outline" className="h-11 w-full">
                  <Link href={`/r/${mine.token}`}>
                    {t("mineLink")}
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                </Button>
              </CardContent>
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
