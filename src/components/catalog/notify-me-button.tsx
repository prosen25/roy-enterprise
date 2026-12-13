"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { notifyMe } from "@/server/actions/catalog";

/** "Notify me when back in stock" for out-of-stock products (BR-STK, AC). */
export function NotifyMeButton({
  productId,
  alreadySet,
  signedIn,
  returnTo,
}: {
  productId: string;
  alreadySet: boolean;
  signedIn: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState(alreadySet);
  const [pending, start] = useTransition();
  if (done)
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700">
        <BellRing className="h-4 w-4" aria-hidden /> We&apos;ll notify you when it&apos;s back in
        stock.
      </p>
    );
  return (
    <Button
      type="button"
      variant="outline"
      loading={pending}
      onClick={() => {
        if (!signedIn) {
          router.push(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
          return;
        }
        start(async () => {
          const res = await notifyMe(productId);
          if (res.ok) {
            setDone(true);
            toast.success("We'll let you know when it's back.");
          } else toast.error("Could not set the alert. Please try again.");
        });
      }}
    >
      <Bell className="h-4 w-4" aria-hidden /> Notify me
    </Button>
  );
}
