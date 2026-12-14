"use client";

import { createContext, useCallback, useContext, useState } from "react";
import Link from "next/link";
import * as Drawer from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ProductImage } from "@/components/catalog/product-image";
import { formatINR } from "@/lib/catalog/price";
import type { PackSpec } from "@/lib/battery-math/pack";
import { addPackToCartAction, addToCartAction, type AddResult } from "@/server/actions/cart";

type Added = Extract<AddResult, { ok: true }>;
type CartContext = {
  /** False while FEATURE_CART is off, and for admins. */
  enabled: boolean;
  add: (productId: string, qty: number, opts?: { quiet?: boolean }) => Promise<boolean>;
  /** One custom pack; the server validates and prices it. */
  addPack: (spec: PackSpec) => Promise<boolean>;
};

const Ctx = createContext<CartContext>({
  enabled: false,
  add: async () => false,
  addPack: async () => false,
});
export const useCart = () => useContext(Ctx);

/** Holds the mini-cart drawer that opens after an add (FR-CRT-01). */
export function CartProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [added, setAdded] = useState<Added | null>(null);

  const add = useCallback<CartContext["add"]>(async (productId, qty, opts) => {
    const r = await addToCartAction(productId, qty);
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    if (r.added === 0) toast.info(`You already have all ${r.qty} available units in your cart.`);
    else {
      if (r.capped) toast.info(`Only ${r.qty} available.`);
      if (!opts?.quiet) setAdded(r);
    }
    return true;
  }, []);

  const addPack = useCallback<CartContext["addPack"]>(async (spec) => {
    const r = await addPackToCartAction(spec);
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    if (r.added === 0) toast.info(`You can order up to ${r.qty} of one pack.`);
    else setAdded(r);
    return true;
  }, []);

  return (
    <Ctx.Provider value={{ enabled, add, addPack }}>
      {children}
      <Drawer.Root open={!!added} onOpenChange={(o) => !o && setAdded(null)}>
        <Drawer.Portal>
          <Drawer.Overlay className="bg-neutral-900/50 fixed inset-0 z-50" />
          <Drawer.Content
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col gap-4 bg-white p-5 shadow-card motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-right"
            aria-describedby={undefined}
            data-testid="mini-cart"
          >
            <div className="flex items-center justify-between">
              <Drawer.Title className="font-heading text-lg font-bold text-primary-700">
                Added to your cart
              </Drawer.Title>
              <Drawer.Close aria-label="Close" className="rounded-sm p-1 hover:bg-primary-100">
                <X className="h-5 w-5" aria-hidden />
              </Drawer.Close>
            </div>
            {/* Battery "charging" fill; static when the user prefers reduced motion. */}
            <div
              className="h-3 overflow-hidden rounded-full border border-primary-700 bg-primary-100"
              aria-hidden
            >
              <div className="h-full w-full origin-left bg-primary-500 motion-safe:animate-charge" />
            </div>
            {added && (
              <>
                <div className="flex gap-3">
                  {added.image && (
                    <ProductImage src={added.image} alt="" className="w-20 shrink-0 rounded-md" />
                  )}
                  <div className="text-sm">
                    <p className="font-semibold">{added.name}</p>
                    <p className="text-neutral-500">Quantity in cart: {added.qty}</p>
                  </div>
                </div>
                <p className="tabular flex justify-between border-t border-border pt-3 text-sm">
                  <span>
                    Cart ({added.count} item{added.count === 1 ? "" : "s"})
                  </span>
                  <strong>{formatINR(added.total)}</strong>
                </p>
              </>
            )}
            <div className="mt-auto grid gap-2">
              <Button asChild>
                <Link href="/checkout" onClick={() => setAdded(null)}>
                  Checkout
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/cart" onClick={() => setAdded(null)}>
                  View cart
                </Link>
              </Button>
              <Button variant="ghost" onClick={() => setAdded(null)}>
                Continue shopping
              </Button>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </Ctx.Provider>
  );
}
