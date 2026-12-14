"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { StatusChip } from "@/components/ui/status-chip";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { trackAction } from "./actions";

export function TrackForm() {
  const [state, action, pending] = useActionState(trackAction, undefined);
  return (
    <>
      <form
        className="space-y-4 rounded-lg border border-border bg-white p-5 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <Field id="orderNo" label="Order number" placeholder="RE-2026-000123" required />
        <Field id="email" label="Email used for the order" type="email" required />
        <Button type="submit" loading={pending}>
          Track
        </Button>
        {state && "error" in state && (
          <p role="alert" className="text-sm font-medium text-danger">
            {state.error}
          </p>
        )}
      </form>
      {state && "orderNo" in state && (
        <section
          className="space-y-3 rounded-lg border border-border bg-white p-5 shadow-card"
          data-testid="track-result"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg">{state.orderNo}</h2>
            <StatusChip status={state.status} />
          </div>
          {state.courier && <p className="text-sm">{state.courier}</p>}
          <StatusTimeline status={state.status} events={state.events} />
        </section>
      )}
    </>
  );
}
