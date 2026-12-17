import type { Locale } from "@/i18n/config";
import { dateParts } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A small calendar page: month on a seat-blue band, the day large, the weekday under it.
 * Decorative (aria-hidden): the full date is always next to it in a <time> element.
 */
export function DateTile({ date, locale, size = "md" }: { date: Date; locale: Locale; size?: "md" | "lg" }) {
  const p = dateParts(date, locale);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 flex-col overflow-hidden rounded-xl border bg-card text-center",
        size === "lg" ? "w-20" : "w-16",
      )}
    >
      <span className="bg-primary py-0.5 text-xs font-semibold text-primary-foreground">{p.month}</span>
      <span
        className={cn(
          "pt-1.5 font-bold leading-none tracking-tight tabular-nums",
          size === "lg" ? "text-4xl" : "text-3xl",
        )}
      >
        {p.day}
      </span>
      <span className="truncate px-1 pt-1 pb-1.5 text-xs text-muted-foreground">{p.weekday}</span>
    </div>
  );
}
