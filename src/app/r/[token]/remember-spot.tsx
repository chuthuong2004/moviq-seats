"use client";

import { useEffect } from "react";
import { rememberSpotAction } from "@/app/actions";

/** Remembers this private link on this device (see rememberSpotAction). Renders nothing. */
export function RememberSpot({ token }: { token: string }) {
  useEffect(() => {
    void rememberSpotAction(token);
  }, [token]);
  return null;
}
