"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { formatINR } from "@/lib/catalog/price";
import { emiPlan, type PaymentMethodCode, type PaymentOption } from "@/lib/orders/payment-methods";
import {
  cancelOrderAction,
  changeMethodAction,
  payAction,
  type CheckoutResult,
} from "@/server/actions/checkout";

/** Method-specific fake form. Nothing typed here is sent to the server or stored. */
function FakeForm({ method, total }: { method: PaymentMethodCode; total: number }) {
  if (method === "UPI") return <Field id="upi" label="UPI ID" defaultValue="demo@upi" />;
  if (method === "CARD")
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field
            id="card"
            label="Card number (test only)"
            defaultValue="4111 1111 1111 1111"
            autoComplete="off"
          />
        </div>
        <Field id="expiry" label="Expiry" defaultValue="12/30" autoComplete="off" />
        <Field id="cvv" label="CVV" defaultValue="123" autoComplete="off" />
      </div>
    );
  if (method === "NETBANKING" || method === "WALLET") {
    const choices =
      method === "NETBANKING"
        ? ["Demo Bank of India", "Sample National Bank", "Prototype Co-op Bank"]
        : ["DemoPay", "SampleWallet"];
    return (
      <label className="block text-sm font-medium">
        {method === "NETBANKING" ? "Bank" : "Wallet"}
        <select className="mt-1 block h-10 w-full rounded-md border border-border bg-white px-3">
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    );
  }
  if (method === "EMI")
    return (
      <fieldset className="space-y-1 text-sm">
        <legend className="mb-1 font-medium">EMI plan (14% a year, illustrative)</legend>
        {emiPlan(total).map((p, i) => (
          <label key={p.months} className="flex gap-2">
            <input type="radio" name="emi" defaultChecked={i === 0} />
            {p.months} months × {formatINR(p.monthly)}
          </label>
        ))}
      </fieldset>
    );
  return null;
}

export function PaymentPanel({
  orderId,
  method,
  total,
  failed,
  options,
}: {
  orderId: string;
  method: PaymentMethodCode;
  total: number;
  failed: boolean;
  options: PaymentOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<CheckoutResult>) =>
    start(async () => {
      setError(null);
      const r = await action();
      if (!r.ok) return setError(r.error);
      router.push(r.url);
      router.refresh();
    });

  return (
    <div className="space-y-4">
      {failed && (
        <div className="space-y-3 rounded-md border border-border p-3">
          <label className="block text-sm font-medium">
            Change payment method
            <select
              className="mt-1 block h-10 w-full rounded-md border border-border bg-white px-3"
              value={method}
              disabled={pending}
              onChange={(e) => run(() => changeMethodAction(orderId, e.target.value))}
            >
              {options.map((o) => (
                <option key={o.method} value={o.method} disabled={!o.available}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <FakeForm key={method} method={method} total={total} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run(() => payAction(orderId, "success"))}>
          Simulate success
        </Button>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => run(() => payAction(orderId, "failure"))}
        >
          Simulate failure
        </Button>
        <Button
          variant="link"
          disabled={pending}
          onClick={() => run(() => cancelOrderAction(orderId, "Cancelled at payment"))}
        >
          Cancel order
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
