import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("event");
  return (
    <main className="space-y-6" aria-busy="true" aria-label={t("loading")}>
      <Skeleton className="h-5 w-24" />
      <div className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <div className="space-y-3">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-5 w-64" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-12 w-56" />
            <div className="grid w-fit grid-cols-10 gap-2">
              {Array.from({ length: 20 }, (_, i) => (
                <Skeleton key={i} className="size-5 rounded-full" />
              ))}
            </div>
          </div>
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
