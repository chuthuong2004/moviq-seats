import { cn } from "@/lib/utils";

/** First letter of the first and last word: "Chi Le" → "CL", "Thương" → "T". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toLocaleUpperCase();
}

/** Initials in a circle. Decorative: the name is always written next to it. */
export function PersonAvatar({ name, tone = "seat" }: { name: string; tone?: "seat" | "queue" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        tone === "seat" ? "bg-primary-soft text-primary" : "bg-queue-soft text-queue",
      )}
    >
      {initials(name)}
    </span>
  );
}
