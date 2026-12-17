import { cn } from "@/lib/utils";

/** Above this many seats, seat glyphs stop being readable; show a proportional bar instead. */
const MAX_SEATS_DRAWN = 120;
/** How many people in line to draw before switching to "+N". */
const MAX_WAITING_DRAWN = 12;

/** One seat: a backrest and a cushion. Taken seats are filled seat blue; free ones are outlined. */
function Seat({ taken, className }: { taken: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className}>
      <rect
        x="3.5"
        y="1.75"
        width="13"
        height="11"
        rx="3.5"
        fill={taken ? "var(--primary)" : "var(--card)"}
        stroke={taken ? "var(--primary)" : "var(--seat-free)"}
        strokeWidth="1.5"
        opacity={taken ? 0.75 : 1}
      />
      <rect
        x="1.75"
        y="10.75"
        width="16.5"
        height="6.5"
        rx="2.5"
        fill={taken ? "var(--primary)" : "var(--card)"}
        stroke={taken ? "var(--primary)" : "var(--seat-free)"}
        strokeWidth="1.5"
      />
    </svg>
  );
}

/**
 * The product's one memorable element (DESIGN.md): the room drawn as seats, then the line of
 * people waiting outside it, numbered in order. Decorative (aria-hidden): the same numbers are
 * always written next to it, and `SeatLegend` spells them out.
 */
export function SeatMap({
  capacity,
  taken,
  waiting = 0,
  className,
}: {
  capacity: number;
  taken: number;
  waiting?: number;
  className?: string;
}) {
  const filled = Math.min(taken, capacity);
  if (capacity > MAX_SEATS_DRAWN) {
    return <SeatBar capacity={capacity} taken={taken} className={className} />;
  }
  const seatSize = capacity <= 40 ? "size-8 sm:size-9" : "size-5 sm:size-6";
  const columns = Math.min(capacity, 10);

  return (
    <div aria-hidden="true" className={cn("space-y-5", className)}>
      <div className="grid w-fit gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {Array.from({ length: capacity }, (_, i) => (
          <Seat key={i} taken={i < filled} className={seatSize} />
        ))}
      </div>
      {waiting > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-dashed pt-4 sm:gap-2">
          {Array.from({ length: Math.min(waiting, MAX_WAITING_DRAWN) }, (_, i) => (
            <span
              key={i}
              className="flex size-8 items-center justify-center rounded-full bg-queue-soft text-xs font-semibold text-queue ring-1 ring-queue/25 tabular-nums"
            >
              {i + 1}
            </span>
          ))}
          {waiting > MAX_WAITING_DRAWN && (
            <span className="pl-1 text-sm font-medium text-queue tabular-nums">+{waiting - MAX_WAITING_DRAWN}</span>
          )}
        </div>
      )}
    </div>
  );
}

/** Compact version for lists: a bar, amber when the event is full. */
export function SeatBar({ capacity, taken, className }: { capacity: number; taken: number; className?: string }) {
  const filled = Math.min(taken, capacity);
  const pct = capacity === 0 ? 0 : (filled / capacity) * 100;
  return (
    <div aria-hidden="true" className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full", filled >= capacity ? "bg-queue/70" : "bg-primary")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** The key to the map, with counts, as real text. */
export function SeatLegend({
  labels,
  taken,
  free,
  waiting,
}: {
  labels: { taken: string; free: string; waiting: string };
  taken: number;
  free: number;
  waiting: number;
}) {
  const items = [
    { label: labels.taken, count: taken, mark: <Seat taken className="size-4" /> },
    { label: labels.free, count: free, mark: <Seat taken={false} className="size-4" /> },
    {
      label: labels.waiting,
      count: waiting,
      mark: <span className="size-3.5 rounded-full bg-queue-soft ring-1 ring-queue/40" />,
    },
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span aria-hidden="true" className="flex size-4 items-center justify-center">
            {item.mark}
          </span>
          {item.label}
          <span className="font-semibold text-foreground tabular-nums">{item.count}</span>
        </li>
      ))}
    </ul>
  );
}
