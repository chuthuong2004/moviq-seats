import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent } from "@/components/ui/card";
import { CreateEventForm } from "./create-event-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("createEvent") };
}

export default async function NewEventPage() {
  const [t, tc] = await Promise.all([getTranslations("newEvent"), getTranslations("common")]);
  return (
    <main className="mx-auto max-w-xl space-y-6">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {tc("allEvents")}
      </Link>
      <div className="space-y-2">
        <h1 className="text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("lead")}</p>
      </div>
      <Card>
        <CardContent>
          <CreateEventForm />
        </CardContent>
      </Card>
    </main>
  );
}
