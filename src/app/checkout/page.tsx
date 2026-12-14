import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { RegisterForm } from "@/app/(auth)/register/register-form";
import { prisma } from "@/lib/prisma";
import { addressSelect } from "@/server/address";
import { getCartView } from "@/server/cart";
import { currentCartOwner, requireCartFeature } from "@/server/session";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  requireCartFeature();
  const session = await auth();
  if (session?.user?.role === "ADMIN") redirect("/admin");
  const view = await getCartView(await currentCartOwner());
  if (view.lines.length === 0 || view.hasIssues) redirect("/cart");

  // Guests sign up inside checkout (SPEC §1.2); their cart follows them.
  if (!session?.user?.id) {
    return (
      <div className="container max-w-lg py-12">
        <Card>
          <CardHeader>
            <h1 className="text-2xl">Create an account to check out</h1>
            <p className="text-sm text-neutral-500">
              Your cart is saved. Prototype: please use fictional details only.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <RegisterForm callbackUrl="/checkout" />
            <p className="text-sm">
              Already registered?{" "}
              <Link
                className="font-semibold text-primary-600 underline"
                href="/login?callbackUrl=%2Fcheckout"
              >
                Log in and continue
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const addresses = await prisma.address.findMany({
    where: { userId: session.user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: addressSelect,
  });

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">Checkout</h1>
      <CheckoutFlow
        addresses={addresses}
        hasBuilderItems={view.lines.some((l) => l.builtToOrder)}
        lines={view.lines.map(({ key, name, qty, lineTotal }) => ({
          key,
          name,
          qty,
          lineTotal,
        }))}
        totals={view.totals}
        couponCode={view.couponError ? null : view.couponCode}
        codLimit={(await getSettings()).codLimit}
      />
      {view.couponError && (
        <p role="alert" className="text-sm font-medium text-danger">
          Coupon {view.couponCode}: {view.couponError} Remove it in your{" "}
          <Link href="/cart" className="underline">
            cart
          </Link>
          .
        </p>
      )}
    </div>
  );
}
