"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import {
  adminCancelAction,
  advanceOrderAction,
  markPaidAction,
  simulateDeliveryAction,
} from "@/server/actions/checkout";

export function AdminOrderActions({
  orderId,
  canAdvance,
  canCancel,
  canMarkPaid,
}: {
  orderId: string;
  canAdvance: boolean;
  canCancel: boolean;
  canMarkPaid: boolean;
}) {
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const run = (action: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await action();
      if (!r.ok) toast.error(r.error ?? "Failed");
    });

  if (!canAdvance && !canCancel)
    return <p className="text-sm text-neutral-500">No further actions for this order.</p>;

  return (
    <div className="flex flex-wrap items-end gap-3">
      {canMarkPaid && (
        <Button disabled={pending} onClick={() => run(() => markPaidAction(orderId))}>
          Mark bank transfer paid
        </Button>
      )}
      {canAdvance && (
        <>
          <Button disabled={pending} onClick={() => run(() => advanceOrderAction(orderId))}>
            Advance status
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => simulateDeliveryAction(orderId))}
          >
            Simulate full delivery
          </Button>
        </>
      )}
      {canCancel && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => adminCancelAction(orderId, reason));
          }}
        >
          <label className="text-sm font-medium">
            Cancellation reason
            <Input value={reason} onChange={(e) => setReason(e.target.value)} required />
          </label>
          <Button type="submit" variant="danger" disabled={pending}>
            Cancel order
          </Button>
        </form>
      )}
    </div>
  );
}
