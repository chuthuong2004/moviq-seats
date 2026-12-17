import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("spot");
  return (
    <main className="mx-auto max-w-xl" aria-busy="true" aria-label={t("loading")}>
      <Card className="gap-0 py-0">
        <div className="flex gap-4 p-6">
          <Skeleton className="h-[88px] w-16 rounded-xl" />
          <div className="flex-1 space-y-2.5 pt-1">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
        <div className="mx-5 border-t-2 border-dashed" />
        <div className="space-y-5 p-6">
          <Skeleton className="h-12 w-56" />
          <div className="flex gap-3">
            <Skeleton className="h-11 w-36" />
            <Skeleton className="h-11 w-28" />
          </div>
        </div>
      </Card>
    </main>
  );
}
