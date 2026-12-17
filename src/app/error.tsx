"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("error");
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-xl space-y-4 py-12">
      <h1 className="text-4xl">{t("title")}</h1>
      <p className="text-muted-foreground">
        {t("body")} {error.digest && t("reference", { digest: error.digest })}
      </p>
      <Button onClick={reset}>{t("retry")}</Button>
    </main>
  );
}
