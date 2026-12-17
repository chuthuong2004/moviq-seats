import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CheckIcon, ClockIcon, KeyRoundIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DateTile } from "@/components/date-tile";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { getRegistration } from "@/lib/seats";
import { CancelButton } from "./cancel-button";
import { FlashToast } from "@/components/flash-toast";
import { CopyLinkButton } from "./copy-link";
import { RememberSpot } from "./remember-spot";

// The token in this URL is the only key to the registration (docs/decisions/002). Keep it out
// of search engines; next.config.ts also sends Referrer-Policy: no-referrer for /r/*.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("yourSpot"), referrer: "no-referrer", robots: { index: false, follow: false } };
}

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
  const [reg, t, locale] = await Promise.all([
    getRegistration(getPool(), token),
    getTranslations("spot"),
    getLocale() as Promise<Locale>,
  ]);
  if (!reg) notFound();

  const active = reg.status !== "cancelled";

  return (
    <main className="mx-auto max-w-xl space-y-6">
      {active && !reg.started && <RememberSpot token={token} />}
      {isNew && active && <FlashToast message={reg.status === "confirmed" ? t("savedToast") : t("waitlistToast")} />}

      {isNew && active && (
        <Alert>
          <KeyRoundIcon />
          <AlertTitle>{t("keepTitle")}</AlertTitle>
          <AlertDescription>{t("keepBody", { email: reg.email })}</AlertDescription>
        </Alert>
      )}

      {/* A ticket: the event on top, a tear line, then where you stand (DESIGN.md "Private page"). */}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex gap-4 p-6">
          <DateTile date={reg.startsAt} locale={locale} />
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm text-muted-foreground">{t("greeting", { name: reg.name })}</p>
            <h1 className="text-2xl text-balance">
              <Link href={`/events/${reg.eventId}`} className="hover:text-primary">
                {reg.eventTitle}
              </Link>
            </h1>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <ClockIcon className="size-3.5 shrink-0" />
              <time dateTime={reg.startsAt.toISOString()}>{formatEventTime(reg.startsAt, locale)}</time>
            </p>
          </div>
        </div>

        <div aria-hidden="true" className="relative h-6">
          <span className="absolute top-0 -left-3 size-6 rounded-full border bg-background" />
          <span className="absolute inset-x-5 top-1/2 border-t-2 border-dashed" />
          <span className="absolute top-0 -right-3 size-6 rounded-full border bg-background" />
        </div>

        <div className="space-y-4 p-6">
          {reg.status === "confirmed" && (
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckIcon className="size-6" />
              </span>
              <p className="text-2xl font-bold tracking-tight">{t("confirmed")}</p>
            </div>
          )}
          {reg.status === "waitlisted" && (
            <div className="space-y-2">
              <p className="flex items-baseline gap-2.5">
                <span className="text-5xl font-bold tracking-tight text-queue tabular-nums">#{reg.position}</span>
                <span className="text-lg font-medium">{t("inLine")}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {reg.position === 1 ? t("next") : t("ahead", { count: (reg.position ?? 1) - 1 })}
              </p>
            </div>
          )}
          {reg.status === "cancelled" && (
            <div className="space-y-2">
              <StatusBadge status={reg.status} position={reg.position} />
              <p className="text-sm text-muted-foreground">
                {t.rich("cancelledBody", {
                  link: (chunks) => (
                    <Link href={`/events/${reg.eventId}`} className="text-primary underline-offset-4 hover:underline">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </div>
          )}

          {active && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {reg.started ? (
                <p className="text-sm text-muted-foreground">{t("started")}</p>
              ) : (
                <CancelButton token={token} confirmed={reg.status === "confirmed"} />
              )}
              <CopyLinkButton />
            </div>
          )}
        </div>
      </Card>
    </main>
  );
}
