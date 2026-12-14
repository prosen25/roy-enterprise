"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BatteryLevel } from "@/components/ui/battery-level";
import { AddressForm } from "@/components/checkout/address-form";
import { OrderSummary, type Totals } from "@/components/cart/order-summary";
import { formatINR } from "@/lib/catalog/price";
import { formatDate } from "@/lib/orders/format";
import { paymentOptions, type PaymentMethodCode } from "@/lib/orders/payment-methods";
import {
  deliveryAction,
  placeOrderAction,
  type AddressView,
  type DeliveryResult,
} from "@/server/actions/checkout";

const STEPS = ["Address", "Delivery", "Payment", "Review"] as const;

type Props = {
  addresses: AddressView[];
  lines: { key: string; name: string; qty: number; lineTotal: number }[];
  hasBuilderItems: boolean;
  totals: Totals;
  couponCode: string | null;
  codLimit: number;
};

/** FR-CHK-01/02: Address → Delivery → Payment → Review. The server re-checks everything. */
export function CheckoutFlow(props: Props) {
  const { addresses, lines, totals, couponCode, codLimit, hasBuilderItems } = props;
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [list, setList] = useState(addresses);
  const [addressId, setAddressId] = useState(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "",
  );
  const [adding, setAdding] = useState(addresses.length === 0);
  const [delivery, setDelivery] = useState<Extract<DeliveryResult, { ok: true }> | null>(null);
  const [method, setMethod] = useState<PaymentMethodCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const address = list.find((a) => a.id === addressId);
  const options = paymentOptions({
    total: totals.total,
    codAllowed: delivery?.codAllowed ?? false,
    codLimit,
    hasBuilderItems,
  });
  const blocked = delivery?.lines.some((l) => l.blocked) ?? false;

  const go = (next: number) => {
    setError(null);
    setStep(next);
  };

  const toDelivery = () =>
    start(async () => {
      setError(null);
      const r = await deliveryAction(addressId);
      if (!r.ok) return setError(r.error);
      setDelivery(r);
      setMethod(null);
      setStep(1);
    });

  const place = () =>
    start(async () => {
      setError(null);
      const r = await placeOrderAction(addressId, method!);
      if (!r.ok) return setError(r.error);
      router.push(r.url);
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <BatteryLevel
            value={(step + 1) * 25}
            tone="primary"
            label={`Checkout step ${step + 1} of ${STEPS.length}`}
          />
          <ol className="flex flex-wrap gap-2 text-sm">
            {STEPS.map((s, i) => (
              <li
                key={s}
                aria-current={i === step ? "step" : undefined}
                className={
                  i === step ? "font-bold text-primary-700" : "font-medium text-neutral-500"
                }
              >
                {i + 1}. {s}
              </li>
            ))}
          </ol>
        </div>

        <section className="space-y-4 rounded-lg border border-border bg-white p-5 shadow-card">
          <h2 className="text-xl">
            {["Delivery address", "Delivery", "Payment method", "Review your order"][step]}
          </h2>

          {step === 0 && (
            <>
              {list.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="sr-only">Saved addresses</legend>
                  {list.map((a) => (
                    <label
                      key={a.id}
                      className="flex cursor-pointer gap-3 rounded-md border border-border p-3 text-sm has-[:checked]:border-primary-600 has-[:checked]:bg-primary-100"
                    >
                      <input
                        type="radio"
                        name="address"
                        className="mt-1 accent-primary-600"
                        checked={addressId === a.id}
                        onChange={() => setAddressId(a.id)}
                      />
                      <span>
                        <strong>{a.label}</strong> · {a.name}, {a.phone}
                        <br />
                        {[a.line1, a.line2, a.city, a.state].filter(Boolean).join(", ")} {a.pincode}
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
              {adding ? (
                <AddressForm
                  onSaved={(a) => {
                    setList((l) => [...l, a]);
                    setAddressId(a.id);
                    setAdding(false);
                  }}
                />
              ) : (
                <Button variant="link" size="sm" onClick={() => setAdding(true)}>
                  Add a new address
                </Button>
              )}
              <div>
                <Button onClick={toDelivery} disabled={!addressId || pending}>
                  Deliver here
                </Button>
              </div>
            </>
          )}

          {step === 1 && delivery && (
            <>
              <p className="text-sm">
                Delivering to <strong>{delivery.city}</strong> {address?.pincode}.
              </p>
              <ul className="divide-y divide-border text-sm">
                {delivery.lines.map((l, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>{l.name}</span>
                    {l.blocked ? (
                      <span role="alert" className="font-semibold text-danger">
                        Cannot ship to this PIN (lithium battery restrictions)
                      </span>
                    ) : (
                      <span className="text-primary-700">Arrives by {formatDate(l.etaDate)}</span>
                    )}
                  </li>
                ))}
              </ul>
              {blocked && (
                <p className="text-sm text-danger">
                  Remove the blocked items from your cart or choose another address.
                </p>
              )}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => go(0)}>
                  Back
                </Button>
                <Button onClick={() => go(2)} disabled={blocked}>
                  Continue to payment
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <fieldset className="space-y-2">
                <legend className="sr-only">Payment method</legend>
                {options.map((o) => (
                  <label
                    key={o.method}
                    className="flex cursor-pointer gap-3 rounded-md border border-border p-3 text-sm has-[:disabled]:cursor-not-allowed has-[:checked]:border-primary-600 has-[:checked]:bg-primary-100"
                  >
                    <input
                      type="radio"
                      name="method"
                      className="mt-1 accent-primary-600"
                      disabled={!o.available}
                      checked={method === o.method}
                      onChange={() => setMethod(o.method)}
                    />
                    <span>
                      <span className="font-semibold">{o.label}</span>
                      {o.reason && <span className="block text-xs">{o.reason}</span>}
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => go(1)}>
                  Back
                </Button>
                <Button onClick={() => go(3)} disabled={!method}>
                  Review order
                </Button>
              </div>
            </>
          )}

          {step === 3 && address && delivery && (
            <>
              <ul className="divide-y divide-border text-sm">
                {lines.map((l) => (
                  <li key={l.key} className="flex justify-between gap-4 py-2">
                    <span>
                      {l.name} × {l.qty}
                    </span>
                    <span className="tabular">{formatINR(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm">
                <strong>Deliver to:</strong> {address.name},{" "}
                {[address.line1, address.city, address.state].join(", ")} {address.pincode} · by{" "}
                {formatDate(delivery.etaDate)}
              </p>
              <p className="text-sm">
                <strong>Pay by:</strong> {options.find((o) => o.method === method)?.label}
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => go(2)}>
                  Back
                </Button>
                <Button onClick={place} loading={pending}>
                  Place order
                </Button>
              </div>
            </>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </section>
      </div>

      <aside
        className="h-fit rounded-lg border border-border bg-white p-5 shadow-card"
        aria-label="Order summary"
      >
        <OrderSummary totals={totals} couponCode={couponCode} />
      </aside>
    </div>
  );
}
