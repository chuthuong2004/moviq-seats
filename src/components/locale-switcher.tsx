"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { setLocaleAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { locales, type Locale } from "@/i18n/config";

const LABELS: Record<Locale, { short: string; name: string }> = {
  en: { short: "EN", name: "English" },
  vi: { short: "VI", name: "Tiếng Việt" },
};

/** Two-option switch. Each option is labelled in its own language, so anyone can find theirs. */
export function LocaleSwitcher({ current }: { current: Locale }) {
  const t = useTranslations("common");
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className="flex gap-1">
      {locales.map((locale) => (
        <Button
          key={locale}
          type="button"
          variant={locale === current ? "secondary" : "ghost"}
          lang={locale}
          aria-pressed={locale === current}
          aria-label={LABELS[locale].name}
          disabled={pending}
          onClick={() => locale !== current && startTransition(() => setLocaleAction(locale))}
          className="h-11 min-w-11 font-semibold"
        >
          {LABELS[locale].short}
        </Button>
      ))}
    </div>
  );
}
