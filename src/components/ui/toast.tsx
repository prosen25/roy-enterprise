"use client";

import { Toaster as Sonner, toast } from "sonner";

/** Toast host (sonner). Call `toast.success("Saved")` from client components. */
export function Toaster() {
  return <Sonner position="bottom-right" richColors closeButton />;
}

export { toast };
