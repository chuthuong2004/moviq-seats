export const locales = ["en", "vi"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** First supported language in an Accept-Language header, e.g. "vi-VN,vi;q=0.9,en;q=0.8" → "vi". */
export function localeFromAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return ranked.map((r) => r.lang).find(isLocale) ?? null;
}

/**
 * Which language to render in. An explicit locale from the caller wins (emails pass the
 * recipient's language), then the visitor's choice (cookie), then the browser, then English.
 * The cookie and header are read lazily so the override path never touches the request.
 */
export async function resolveLocale(
  requested: string | undefined,
  readCookie: () => Promise<string | undefined>,
  readAcceptLanguage: () => Promise<string | null>,
): Promise<Locale> {
  if (isLocale(requested)) return requested;
  const cookie = await readCookie();
  if (isLocale(cookie)) return cookie;
  return localeFromAcceptLanguage(await readAcceptLanguage()) ?? defaultLocale;
}
