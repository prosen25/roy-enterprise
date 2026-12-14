"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ProductImage } from "@/components/catalog/product-image";
import { useCart } from "@/components/cart/cart-provider";
import { formatINR } from "@/lib/catalog/price";

export type BundleItem = {
  id: string;
  slug: string;
  name: string;
  price: number;
  image: string | null;
};

/** "Frequently bought together" (FR-CAT-05). The first item is the product being viewed. */
export function BoughtTogether({ items }: { items: BundleItem[] }) {
  const { enabled, add } = useCart();
  const [picked, setPicked] = useState(() => new Set(items.map((i) => i.id)));
  const [pending, start] = useTransition();
  const chosen = items.filter((i) => picked.has(i.id));

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };

  const addAll = () =>
    start(async () => {
      let added = 0;
      for (const item of chosen) if (await add(item.id, 1, { quiet: true })) added++;
      if (added) toast.success(`Added ${added} item${added === 1 ? "" : "s"} to your cart`);
    });

  return (
    <section aria-labelledby="together-heading" data-testid="bought-together">
      <h2 id="together-heading" className="mb-3 text-2xl">
        Frequently bought together
      </h2>
      <div className="rounded-lg border border-border bg-white p-4">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3">
              {enabled && (
                <input
                  type="checkbox"
                  checked={picked.has(i.id)}
                  onChange={() => toggle(i.id)}
                  aria-label={`Include ${i.name}`}
                  className="accent-primary-600"
                />
              )}
              <ProductImage src={i.image} alt="" className="w-16 shrink-0 rounded-md" />
              <span className="min-w-0 text-sm">
                <Link href={`/product/${i.slug}`} className="font-semibold hover:underline">
                  {i.name}
                </Link>
                <span className="tabular block text-neutral-500">{formatINR(i.price)}</span>
              </span>
            </li>
          ))}
        </ul>
        {enabled && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <p className="tabular text-sm">
              Total for {chosen.length}:{" "}
              <strong>{formatINR(chosen.reduce((s, i) => s + i.price, 0))}</strong>
            </p>
            <Button onClick={addAll} disabled={pending || chosen.length === 0}>
              <ShoppingCart className="h-4 w-4" aria-hidden /> Add all to cart
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
