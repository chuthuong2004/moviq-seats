"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarIcon } from "lucide-react";
import { enGB } from "react-day-picker/locale/en-GB";
import { vi } from "react-day-picker/locale/vi";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Locale } from "@/i18n/config";
import { formatEventTime, todayInZone, zonedDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// Every 15 minutes: enough precision for an event start, short enough to scroll.
const TIMES = Array.from({ length: 96 }, (_, i) => {
  const h = String(Math.floor(i / 4)).padStart(2, "0");
  const m = String((i % 4) * 15).padStart(2, "0");
  return `${h}:${m}`;
});
const DEFAULT_TIME = "19:00";

/** "YYYY-MM-DD" → a Date at local midnight, the calendar's notion of a day. */
function ymdToLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function localDateToYmd(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDay(ymd: string, locale: Locale): string {
  // The date part of formatEventTime, so the button reads like the event page ("T5, 24/12/2026").
  return formatEventTime(zonedDateTime(ymd, "12:00") ?? new Date(), locale)
    .split(", ")
    .slice(0, -1)
    .join(", ");
}

/**
 * Date (shadcn Calendar in a Popover) and time (shadcn Select) for an event start, both in the
 * app's time zone. Submits `startsAt` as an exact ISO instant and `startsAtLocal` ("YYYY-MM-DDTHH:mm")
 * so the form can be refilled after a validation error.
 */
export function StartsAtPicker({
  defaultLocal,
  invalid,
  describedBy,
  onChange,
}: {
  defaultLocal?: string;
  invalid?: boolean;
  describedBy?: string;
  onChange?: (iso: string) => void;
}) {
  const t = useTranslations("newEvent");
  const locale = useLocale() as Locale;
  const [initialDay, initialTime] = (defaultLocal ?? "").split("T");
  const [day, setDay] = useState(/^\d{4}-\d{2}-\d{2}$/.test(initialDay ?? "") ? initialDay : "");
  const [time, setTime] = useState(TIMES.includes(initialTime ?? "") ? initialTime : DEFAULT_TIME);
  const [open, setOpen] = useState(false);
  const today = useMemo(() => ymdToLocalDate(todayInZone()), []);
  // Weekday and month labels from the messages, so Vietnamese reads "T2 … CN" and "Tháng 12, 2026"
  // like the date tile, instead of the library's "Th 2" and "Tháng Mười Hai".
  const weekdays = t.raw("weekdaysShort") as string[];
  const formatters = {
    formatWeekdayName: (date: Date) => weekdays[date.getDay()],
    formatCaption: (date: Date) =>
      t("calendarCaption", {
        monthName: date.toLocaleString(locale === "vi" ? "vi-VN" : "en-GB", { month: "long" }),
        monthNumber: date.getMonth() + 1,
        year: date.getFullYear(),
      }),
  };

  const iso = day ? (zonedDateTime(day, time)?.toISOString() ?? "") : "";

  function update(nextDay: string, nextTime: string) {
    setDay(nextDay);
    setTime(nextTime);
    onChange?.(nextDay ? (zonedDateTime(nextDay, nextTime)?.toISOString() ?? "") : "");
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="startsAtDate"
            type="button"
            variant="outline"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(
              "h-11 w-full justify-start gap-2 border-input bg-transparent px-3 font-normal hover:bg-muted/50 aria-expanded:bg-transparent",
              !day && "text-muted-foreground",
              invalid && "border-destructive",
            )}
          >
            <CalendarIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            {day ? formatDay(day, locale) : t("pickDate")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={locale === "vi" ? vi : enGB}
            formatters={formatters}
            selected={day ? ymdToLocalDate(day) : undefined}
            defaultMonth={day ? ymdToLocalDate(day) : today}
            disabled={{ before: today }}
            onSelect={(date) => {
              if (!date) return;
              update(localDateToYmd(date), time);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <Select value={time} onValueChange={(next) => update(day, next)}>
        <SelectTrigger
          id="startsAtTime"
          aria-label={t("time")}
          aria-describedby={describedBy}
          className="w-full px-3 data-[size=default]:h-11"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-72">
          {TIMES.map((value) => (
            <SelectItem key={value} value={value}>
              {value}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <input type="hidden" name="startsAtLocal" value={day ? `${day}T${time}` : ""} />
      <input type="hidden" name="startsAt" value={iso} />
    </div>
  );
}
