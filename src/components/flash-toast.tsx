"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Shows a success toast once after a redirect (the action adds ?new=1 or ?created=1), then
 * drops the query string so a reload or a shared copy of the URL does not repeat it.
 */
export function FlashToast({ message }: { message: string }) {
  useEffect(() => {
    toast.success(message);
    window.history.replaceState(null, "", window.location.pathname);
  }, [message]);
  return null;
}
