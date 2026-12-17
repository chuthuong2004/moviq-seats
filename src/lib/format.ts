import type { Locale } from "@/i18n/config";

// One display time zone for the whole app (docs/spec.md A8). Stored times are UTC
// (timestamptz); only the display uses this zone.
export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE ?? "Asia/Ho_Chi_Minh";

/**
 * The format DESIGN.md asks for: day, date, time and zone.
 * en: "Sun 20 Dec 2026, 19:00 (GMT+7)"   vi: "CN, 20/12/2026, 19:00 (GMT+7)"
 */
export function formatEventTime(date: Date, locale: Locale = "en"): string {
  const parts = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: locale === "vi" ? "2-digit" : "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const time = `${get("hour")}:${get("minute")} (${get("timeZoneName")})`;
  if (locale === "vi") return `${get("weekday")}, ${get("day")}/${get("month")}/${get("year")}, ${time}`;
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}, ${time}`;
}

const VI_WEEKDAY: Record<string, string> = {
  Mon: "T2",
  Tue: "T3",
  Wed: "T4",
  Thu: "T5",
  Fri: "T6",
  Sat: "T7",
  Sun: "CN",
};

export type DateParts = { day: string; month: string; weekday: string; time: string; zone: string };

/**
 * The pieces of an event time for the calendar tile, in the app time zone.
 * en: { day: "20", month: "Dec", weekday: "Sun", time: "19:00", zone: "GMT+7" }
 * vi: { day: "20", month: "Thg 12", weekday: "CN", time: "19:00", zone: "GMT+7" }
 */
export function dateParts(date: Date, locale: Locale = "en"): DateParts {
  const vi = locale === "vi";
  // Weekday always read in English, then mapped: ICU builds disagree on Vietnamese short
  // weekdays ("Th 2" in Node, "Thứ 2" in Chrome), and the tile needs the calendar form "T2".
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: vi ? "numeric" : "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: get("day"),
    month: vi ? `Thg ${get("month")}` : get("month"),
    weekday: vi ? VI_WEEKDAY[get("weekday")] : get("weekday"),
    time: `${get("hour")}:${get("minute")}`,
    zone: get("timeZoneName"),
  };
}
