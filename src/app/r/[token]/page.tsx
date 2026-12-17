import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CalendarIcon, KeyRoundIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { getPool } from "@/lib/db";
import { formatEventTime } from "@/lib/format";
import { getRegistration } from "@/lib/seats";
import { CancelButton } from "./cancel-button";
import { FlashToast } from "@/components/flash-toast";
import { CopyLinkButton } from "./copy-link";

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
      {isNew && active && <FlashToast message={reg.status === "confirmed" ? t("savedToast") : t("waitlistToast")} />}

      {isNew && active && (
        <Alert>
          <KeyRoundIcon />
          <AlertTitle>{t("keepTitle")}</AlertTitle>
          <AlertDescription>{t("keepBody", { email: reg.email })}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t("greeting", { name: reg.name })}</p>
            <h1 className="text-3xl text-balance">
              <Link href={`/events/${reg.eventId}`} className="hover:underline">
                {reg.eventTitle}
              </Link>
            </h1>
            <p className="flex items-center gap-2 text-muted-foreground">
              <CalendarIcon className="size-4 shrink-0" />
              <time dateTime={reg.startsAt.toISOString()}>{formatEventTime(reg.startsAt, locale)}</time>
            </p>
          </div>

          <div className="space-y-2">
            <StatusBadge status={reg.status} position={reg.position} />
            {reg.status === "waitlisted" && (
              <p className="text-sm text-muted-foreground">
                {reg.position === 1 ? t("next") : t("ahead", { count: (reg.position ?? 1) - 1 })}
              </p>
            )}
            {reg.status === "cancelled" && (
              <p className="text-sm text-muted-foreground">
                {t.rich("cancelledBody", {
                  link: (chunks) => (
                    <Link href={`/events/${reg.eventId}`} className="text-primary underline-offset-4 hover:underline">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            )}
          </div>

          {active && (
            <div className="flex flex-wrap items-center gap-3 border-t pt-6">
              {reg.started ? (
                <p className="text-sm text-muted-foreground">{t("started")}</p>
              ) : (
                <CancelButton token={token} confirmed={reg.status === "confirmed"} />
              )}
              <CopyLinkButton />
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
