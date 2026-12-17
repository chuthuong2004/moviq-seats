import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("event");
  return (
    <main className="space-y-6" aria-busy="true" aria-label={t("loading")}>
      <Skeleton className="h-5 w-28" />
      <div className="flex gap-5">
        <Skeleton className="h-24 w-20 rounded-xl" />
        <div className="flex-1 space-y-3 pt-1">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-5 w-64" />
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-[1fr_360px]">
        <Card>
          <CardContent className="space-y-6">
            <Skeleton className="h-10 w-40" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} className="size-9 rounded-lg" />
              ))}
            </div>
            <Skeleton className="h-4 w-72" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
