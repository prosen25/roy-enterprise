"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { reorderAction } from "@/server/actions/cart";
import { cancelOrderAction } from "@/server/actions/checkout";

export function ReorderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await reorderAction(orderId);
          if (!r.ok) return void toast.error(r.error);
          toast.success(r.message ?? "Added to cart");
          router.push("/cart");
        })
      }
    >
      Reorder
    </Button>
  );
}

/** FR-ORD-03: cancel with a reason. */
export function CancelOrder({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Cancel order
      </Button>
    );
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await cancelOrderAction(orderId, reason);
          if (!r.ok) toast.error(r.error);
          else toast.success("Order cancelled");
        });
      }}
    >
      <label className="min-w-[14rem] flex-1 text-sm font-medium">
        Reason for cancelling
        <Input value={reason} onChange={(e) => setReason(e.target.value)} required />
      </label>
      <Button type="submit" variant="danger" disabled={pending}>
        Confirm cancellation
      </Button>
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
        Keep order
      </Button>
    </form>
  );
}
