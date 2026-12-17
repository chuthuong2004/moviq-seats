import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { APP_TIMEZONE } from "@/lib/format";
import { LOCALE_COOKIE, resolveLocale } from "./config";

// No locale in the URL (ADR 004): event and private links stay the same in both languages.
export default getRequestConfig(async ({ locale: requested }) => {
  // `requested` is set when code calls `getTranslations({ locale })`. Emails rely on it: a
  // promotion email goes out in the promoted person's language, not the canceller's.
  const locale = await resolveLocale(
    requested,
    async () => (await cookies()).get(LOCALE_COOKIE)?.value,
    async () => (await headers()).get("accept-language"),
  );
  return {
    locale,
    timeZone: APP_TIMEZONE,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
