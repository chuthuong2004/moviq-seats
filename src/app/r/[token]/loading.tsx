import { Card, CardContent } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("spot");
  return (
    <main className="mx-auto max-w-xl" aria-busy="true" aria-label={t("loading")}>
      <Card>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-5 w-56" />
          </div>
          <Skeleton className="h-7 w-32 rounded-full" />
          <div className="flex gap-3 border-t pt-6">
            <Skeleton className="h-11 w-36" />
            <Skeleton className="h-11 w-28" />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
