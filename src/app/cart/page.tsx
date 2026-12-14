import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CartLines, CartPinCheck, CouponForm } from "@/components/cart/cart-client";
import { OrderSummary } from "@/components/cart/order-summary";
import { getCartView } from "@/server/cart";
import { currentCartOwner, requireCartFeature } from "@/server/session";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  requireCartFeature();
  const session = await auth();
  const view = await getCartView(await currentCartOwner());

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">Your cart</h1>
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
