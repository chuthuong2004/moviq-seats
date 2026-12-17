import { Card } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("home");
  return (
    <main className="space-y-8" aria-busy="true" aria-label={t("loading")}>
      <div className="space-y-3">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Card className="gap-0 p-0">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-6 border-b p-5 last:border-0">
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-44" />
            </div>
            <Skeleton className="h-6 w-28" />
          </div>
        ))}
      </Card>
    </main>
  );
}
