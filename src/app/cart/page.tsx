import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingCart, TriangleAlert } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CartLines, CartPinCheck, CouponForm } from "@/components/cart/cart-client";
import { OrderSummary } from "@/components/cart/order-summary";
import { getCartView } from "@/server/cart";
import { currentCartOwner, requireCartFeature } from "@/server/session";
import { cartMismatches } from "@/lib/battery-math";
import { loadCatalog } from "@/server/catalog/queries";
import { getCompatRules } from "@/server/catalog/compat";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  requireCartFeature();
  const session = await auth();
  const view = await getCartView(await currentCartOwner());
  const [catalog, rules] = await Promise.all([loadCatalog(), getCompatRules()]);
  const inCart = new Set(view.lines.map((l) => l.key));
  const mismatches = cartMismatches(
    [...catalog.filter((p) => inCart.has(p.id)), ...view.packs],
    rules,
  );

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">Your cart</h1>
      {mismatches.length > 0 && (
        <div
          role="alert"
          className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          data-testid="compat-warning"
        >
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Check your charger before you order</p>
            <ul>
              {mismatches.map((m) => (
                <li key={m.productId}>
                  <strong>{m.name}</strong>: {m.reason}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {view.lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-7 w-7" aria-hidden />}
          title="Your cart is empty"
          description="Browse batteries, chargers and accessories to get started."
          action={
            <Button asChild>
              <Link href="/shop">Browse products</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <CartLines lines={view.lines} signedIn={session?.user?.role === "CUSTOMER"} />
          <aside
            className="h-fit space-y-5 rounded-lg border border-border bg-white p-5 shadow-card"
            aria-label="Order summary"
          >
            <CouponForm applied={view.couponCode} error={view.couponError} />
            <CartPinCheck />
            <OrderSummary totals={view.totals} couponCode={view.couponCode} />
            {view.hasIssues ? (
              <Button className="w-full" disabled>
                Proceed to checkout
              </Button>
            ) : (
              <Button asChild className="w-full">
                <Link href="/checkout">Proceed to checkout</Link>
              </Button>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
