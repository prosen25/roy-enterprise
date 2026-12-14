"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QtyStepper } from "@/components/cart/qty-stepper";
import { useCart } from "@/components/cart/cart-provider";
import { formatINR } from "@/lib/catalog/price";

/** Quantity, "Add to cart" and "Buy now" on the product page, plus the mobile sticky bar. */
export function AddToCartPanel({
  productId,
  name,
  stock,
  price,
}: {
  productId: string;
  name: string;
  stock: number;
  price: number;
}) {
  const { enabled, add } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [pending, start] = useTransition();
  if (!enabled || stock <= 0) return null;

  const addNow = () => start(async () => void (await add(productId, qty)));
  const buyNow = () =>
    start(async () => {
      if (await add(productId, qty, { quiet: true })) router.push("/checkout");
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <QtyStepper value={qty} max={stock} label={`Quantity of ${name}`} onChange={setQty} />
        <Button onClick={addNow} disabled={pending}>
          <ShoppingCart className="h-4 w-4" aria-hidden /> Add to cart
        </Button>
        <Button variant="outline" onClick={buyNow} disabled={pending}>
          Buy now
        </Button>
      </div>
      <div
        data-sticky-buy
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 shadow-card lg:hidden"
      >
        <span className="tabular font-heading text-lg font-bold text-primary-700">
          {formatINR(price)}
        </span>
        <Button onClick={addNow} disabled={pending}>
          Add to cart
        </Button>
      </div>
    </>
  );
}

export function QuickAddButton({ productId, name }: { productId: string; name: string }) {
  const { enabled, add } = useCart();
  const [pending, start] = useTransition();
  if (!enabled) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={`Add ${name} to cart`}
      disabled={pending}
      onClick={() => start(async () => void (await add(productId, 1)))}
    >
      <ShoppingCart className="h-4 w-4" aria-hidden /> Add
    </Button>
  );
}
