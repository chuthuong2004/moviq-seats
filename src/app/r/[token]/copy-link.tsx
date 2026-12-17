"use client";

import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyLinkButton() {
  const t = useTranslations("spot");
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href.split("?")[0]);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }
  return (
    <Button variant="ghost" className="h-11" onClick={copy}>
      <CopyIcon data-icon="inline-start" />
      {t("copyLink")}
    </Button>
  );
}
