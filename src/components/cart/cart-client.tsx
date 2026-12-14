"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { BatteryCharging } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { ProductImage } from "@/components/catalog/product-image";
import { QtyStepper } from "@/components/cart/qty-stepper";
import { PACK_LEAD_DAYS } from "@/lib/battery-math/pack";
import { formatINR } from "@/lib/catalog/price";
import { formatDate } from "@/lib/orders/format";
import type { CartLineView } from "@/server/cart";
import {
  applyCouponAction,
  checkCartPinAction,
  moveToWishlistAction,
  removeCouponAction,
  removeItemAction,
  setQtyAction,
  type ActionResult,
  type CartPinResult,
} from "@/server/actions/cart";

function useCartAction() {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await action();
      if (!r.ok) toast.error(r.error);
      else if (r.message) toast.success(r.message);
    });
  return [pending, run] as const;
}

export function CartLines({ lines, signedIn }: { lines: CartLineView[]; signedIn: boolean }) {
  const [pending, run] = useCartAction();
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-white shadow-card">
      {lines.map((l) => (
        <li key={l.key} className="flex gap-4 p-4" data-testid="cart-line">
          {l.builtToOrder ? (
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-primary-100 text-primary-600 sm:w-24"
              aria-hidden
            >
              <BatteryCharging className="h-8 w-8" />
            </div>
          ) : (
            <ProductImage src={l.image} alt="" className="h-20 w-20 shrink-0 rounded-md sm:w-24" />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <Link href={l.href} className="text-sm font-semibold hover:underline">
                  {l.name}
                </Link>
                {l.chips && <p className="text-xs text-neutral-500">{l.chips}</p>}
                {l.summary && <p className="text-xs text-neutral-500">{l.summary}</p>}
                {l.builtToOrder && (
                  <p className="text-xs font-medium text-primary-700">
                    Built to order · ships in {PACK_LEAD_DAYS} working days
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="tabular font-semibold" data-testid="line-total">
                  {formatINR(l.lineTotal)}
                </p>
                <p className="tabular text-xs text-neutral-500">
                  {formatINR(l.unitPrice)} each
                  {l.tierPct > 0 && (
                    <span className="font-semibold text-primary-600"> · {l.tierPct}% off</span>
                  )}
                </p>
              </div>
            </div>
            {l.upsell && <p className="text-xs font-medium text-primary-700">{l.upsell}</p>}
            {l.issue && (
              <p role="alert" className="text-xs font-semibold text-danger">
                {l.issue}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {l.stock > 0 && (
                <QtyStepper
                  value={l.qty}
                  max={l.stock}
                  label={`Quantity of ${l.name}`}
                  disabled={pending}
                  onChange={(q) => run(() => setQtyAction(l.key, q))}
                />
              )}
              <Button
                variant="link"
                size="sm"
                disabled={pending}
                aria-label={`Remove ${l.name} from cart`}
                onClick={() => run(() => removeItemAction(l.key))}
              >
                Remove
              </Button>
              {signedIn && l.productId && (
                <Button
                  variant="link"
                  size="sm"
                  disabled={pending}
                  onClick={() => run(() => moveToWishlistAction(l.productId!))}
                >
                  Move to wishlist
                </Button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CouponForm({ applied, error }: { applied: string | null; error: string | null }) {
  const id = useId();
  const [code, setCode] = useState("");
  const [pending, run] = useCartAction();
  if (applied)
    return (
      <div className="text-sm">
        <div className="flex items-center justify-between gap-2">
          <span>
            Coupon <strong>{applied}</strong>
          </span>
          <Button
            variant="link"
            size="sm"
            disabled={pending}
            onClick={() => run(removeCouponAction)}
          >
            Remove coupon
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-xs font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => applyCouponAction(code));
      }}
      className="space-y-1"
    >
      <label htmlFor={id} className="text-sm font-medium">
        Coupon code
      </label>
      <div className="flex gap-2">
        <Input id={id} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <Button type="submit" variant="secondary" disabled={pending}>
          Apply
        </Button>
      </div>
    </form>
  );
}

export function CartPinCheck() {
  const id = useId();
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<CartPinResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setResult(await checkCartPinAction(pin)));
      }}
      className="space-y-1"
    >
      <label htmlFor={id} className="text-sm font-medium">
        Delivery PIN code
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          Check
        </Button>
      </div>
      <div aria-live="polite" className="text-sm" data-testid="cart-pin-result">
        {result?.status === "invalid" && (
          <p className="text-danger">Enter a valid 6-digit PIN code.</p>
        )}
        {result?.status === "not-serviceable" && (
          <p className="font-medium text-danger">Sorry, we don&apos;t deliver here yet.</p>
        )}
        {result?.status === "ok" &&
          (result.blocked.length ? (
            <ul className="text-danger">
              {result.blocked.map((name) => (
                <li key={name}>
                  <strong>{name}</strong>: Cannot ship to this PIN (lithium battery restrictions).
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-primary-700">
              Delivers to {result.city} by {formatDate(result.etaDate)}.
            </p>
          ))}
      </div>
    </form>
  );
}
