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
      <ul className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="space-y-5 rounded-xl border bg-card p-5">
            <div className="flex gap-4">
              <Skeleton className="h-[88px] w-16 rounded-xl" />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
            <Skeleton className="h-1.5 w-full" />
          </li>
        ))}
      </ul>
    </main>
  );
}
