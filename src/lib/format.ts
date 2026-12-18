import type { Locale } from "@/i18n/config";

// One display time zone for the whole app (docs/spec.md A8). Stored times are UTC
// (timestamptz); only the display uses this zone.
export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE ?? "Asia/Ho_Chi_Minh";

// ICU builds disagree on Vietnamese short weekdays ("Th 5" in Node, "Thứ 5" in Chrome), so the
// weekday is read in English and mapped to the calendar form T2…T7, CN.
const VI_WEEKDAY: Record<string, string> = {
  Mon: "T2",
  Tue: "T3",
  Wed: "T4",
  Thu: "T5",
  Fri: "T6",
  Sat: "T7",
  Sun: "CN",
};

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
  if (locale === "vi") {
    const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, weekday: "short" }).format(date);
    return `${VI_WEEKDAY[weekday]}, ${get("day")}/${get("month")}/${get("year")}, ${time}`;
  }
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}, ${time}`;
}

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

/** Milliseconds the given zone is ahead of UTC at that instant (e.g. +7 h for Ho Chi Minh City). */
function zoneOffsetMs(date: Date, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * The exact instant of a wall-clock date and time in the app's zone, e.g. ("2026-12-20", "19:00")
 * → 2026-12-20T12:00:00Z for Ho Chi Minh City. The create form uses it so an organizer types the
 * time attendees will see, whatever zone their own computer is in (spec A8).
 */
export function zonedDateTime(ymd: string, hm: string, timeZone: string = APP_TIMEZONE): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  const t = /^(\d{2}):(\d{2})$/.exec(hm);
  if (!d || !t) return null;
  const wallAsUtc = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  let instant = wallAsUtc - zoneOffsetMs(new Date(wallAsUtc), timeZone);
  // Near a daylight-saving change the offset at the guess can differ from the offset at the result.
  const corrected = wallAsUtc - zoneOffsetMs(new Date(instant), timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant);
}

/** Today's date in the app's zone as "YYYY-MM-DD". */
export function todayInZone(now: Date = new Date(), timeZone: string = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
