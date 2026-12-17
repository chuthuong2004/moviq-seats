import { CheckIcon, ClockIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { RegistrationStatus } from "@/lib/seats";

/** Status is always icon + words, never color alone (DESIGN.md "Components"). */
export function StatusBadge({ status, position }: { status: RegistrationStatus; position: number | null }) {
  const t = useTranslations("spot");
  if (status === "confirmed") {
    return (
      <Badge className="h-7 bg-success-soft px-3 text-sm text-success">
        <CheckIcon data-icon="inline-start" />
        {t("confirmed")}
      </Badge>
    );
  }
  if (status === "waitlisted") {
    return (
      <Badge className="h-7 bg-queue-soft px-3 text-sm text-queue">
        <ClockIcon data-icon="inline-start" />
        {t("waitlisted", { position: position ?? 0 })}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="h-7 px-3 text-sm text-muted-foreground">
      <XIcon data-icon="inline-start" />
      {t("cancelled")}
    </Badge>
  );
}

/** Seat availability for an event, used in the event list. */
export function AvailabilityBadge({
  capacity,
  confirmed,
  waiting,
}: {
  capacity: number;
  confirmed: number;
  waiting: number;
}) {
  const t = useTranslations("common");
  const left = Math.max(capacity - confirmed, 0);
  if (left > 0) {
    return (
      <Badge variant="outline" className="h-6 border-primary/40 px-2.5 text-primary">
        {t("seatsLeft", { count: left })}
      </Badge>
    );
  }
  return (
    <Badge className="h-6 bg-queue-soft px-2.5 text-queue">
      <ClockIcon data-icon="inline-start" />
      {t("fullWaiting", { count: waiting })}
    </Badge>
  );
}
