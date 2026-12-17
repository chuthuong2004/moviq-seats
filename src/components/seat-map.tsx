import { cn } from "@/lib/utils";

/** Above this many seats, dots stop being readable; show a proportional bar instead (DESIGN.md). */
const MAX_DOTS = 120;

/** How many waiting people to draw outside the hall before switching to "+N". */
const MAX_WAITING_DOTS = 10;

/**
 * Capacity drawn as a small hall: filled dots are taken seats, outlined dots are free, and
 * amber dots after the hall are the people waiting in line.
 * Decorative only (aria-hidden): every use sits next to the same numbers in words.
 */
export function SeatMap({
  capacity,
  taken,
  waiting = 0,
  size = "lg",
  className,
}: {
  capacity: number;
  taken: number;
  waiting?: number;
  size?: "sm" | "lg";
  className?: string;
}) {
  const filled = Math.min(taken, capacity);

  if (capacity > MAX_DOTS || size === "sm") {
    const pct = capacity === 0 ? 0 : (filled / capacity) * 100;
    return (
      <div aria-hidden="true" className={cn("h-2 w-full overflow-hidden rounded-full bg-seat-free", className)}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className={cn("flex flex-wrap items-start gap-x-6 gap-y-4", className)}>
      <div className="grid w-fit grid-cols-10 gap-1.5 sm:gap-2">
        {Array.from({ length: capacity }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-4 rounded-full sm:size-5",
              i < filled ? "bg-primary" : "border-2 border-seat-free bg-card",
            )}
          />
        ))}
      </div>
      {waiting > 0 && (
        <div className="flex items-center gap-1.5 border-l-2 border-dashed border-seat-free pl-6 sm:gap-2">
          {Array.from({ length: Math.min(waiting, MAX_WAITING_DOTS) }, (_, i) => (
            <span key={i} className="size-4 rounded-full bg-queue/70 sm:size-5" />
          ))}
          {waiting > MAX_WAITING_DOTS && (
            <span className="text-sm font-medium text-queue tabular-nums">+{waiting - MAX_WAITING_DOTS}</span>
          )}
        </div>
      )}
    </div>
  );
}
