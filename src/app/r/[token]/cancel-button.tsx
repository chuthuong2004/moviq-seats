"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { cancelAction } from "@/app/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function CancelButton({ token, confirmed }: { token: string; confirmed: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const t = useTranslations("cancel");
  const label = confirmed ? t("cancelSeat") : t("leaveWaitlist");

  function onConfirm(event: React.MouseEvent) {
    // Keep the dialog open until the server answers, so a failure is shown in context.
    event.preventDefault();
    startTransition(async () => {
      const result = await cancelAction(token);
      if (result.message) {
        toast.error(result.message);
      } else {
        toast.success(confirmed ? t("doneSeat") : t("doneWaitlist"));
      }
      setOpen(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="h-11">
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmed ? t("titleSeat") : t("titleWaitlist")}</AlertDialogTitle>
          <AlertDialogDescription>{confirmed ? t("bodySeat") : t("bodyWaitlist")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("keep")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? t("pending") : label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
