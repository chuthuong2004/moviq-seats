import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Toaster } from "@/components/ui/sonner";
import type { Locale } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: { default: "Seats", template: "%s · Seats" }, description: t("description") };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await getLocale()) as Locale;
  const tc = await getTranslations("common");
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>
          <header className="border-b bg-card">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
              <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
                <SeatMark />
                Seats
              </Link>
              <LocaleSwitcher current={locale} />
            </div>
          </header>
          <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">{children}</div>
          <Toaster theme="light" position="top-center" containerAriaLabel={tc("notifications")} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

/** Three seats, the middle one taken: the product in one glyph. */
function SeatMark() {
  return (
    <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
      <circle cx="3" cy="5" r="2.75" fill="none" stroke="var(--seat-free)" strokeWidth="1.5" />
      <circle cx="11" cy="5" r="3.5" fill="var(--primary)" />
      <circle cx="19" cy="5" r="2.75" fill="none" stroke="var(--seat-free)" strokeWidth="1.5" />
    </svg>
  );
}
