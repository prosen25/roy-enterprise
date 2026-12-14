import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Recycle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderSummary } from "@/components/cart/order-summary";
import { formatINR } from "@/lib/catalog/price";
import { formatDate } from "@/lib/orders/format";
import { isAwaitingPayment } from "@/lib/orders/state";
import { configurationOf, getOrder } from "@/server/orders/service";
import { requireCartFeature, requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "Order confirmed" };

/** FR-CHK-06. */
export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  requireCartFeature();
  const { orderNo } = await params;
  const user = await requireCustomer(`/order/${orderNo}/confirmation`);
  const order = await getOrder({ orderNo }, user.id);
  if (!order || order.status === "CANCELLED" || isAwaitingPayment(order.status)) notFound();

  return (
    <div className="container max-w-2xl space-y-6 py-10">
      <header className="space-y-2 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary-600" aria-hidden />
        <h1 className="text-3xl">Thank you, your order is confirmed</h1>
        <p>
          Order number <strong data-testid="order-no">{order.orderNo}</strong>
        </p>
        <p className="text-sm text-neutral-500">
          Estimated delivery {formatDate(order.estimatedDelivery)}
        </p>
      </header>

      <section className="space-y-4 rounded-lg border border-border bg-white p-5 shadow-card">
        <ul className="divide-y divide-border text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 py-2">
              <span>
                {i.name} × {i.qty}
                {configurationOf(i) && (
                  <span className="block text-xs text-neutral-500">{configurationOf(i)}</span>
                )}
              </span>
              <span className="tabular">{formatINR(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <OrderSummary totals={order} couponCode={order.couponCode} />
      </section>

      <section className="rounded-lg border border-border bg-white p-5 text-sm shadow-card">
        <h2 className="mb-2 text-lg">Next steps</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Track your order from your account or the order tracking page.</li>
          <li>
            Keep your invoice; warranty registration is added after delivery in a later phase.
          </li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`/account/orders/${order.orderNo}`}>Track order</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/shop">Continue shopping</Link>
          </Button>
        </div>
      </section>

      <p className="flex items-center gap-3 rounded-lg bg-primary-100 p-4 text-sm font-semibold text-primary-700">
        <Recycle className="h-6 w-6 shrink-0" aria-hidden />
        Recycle your old battery and earn Green Credits. The take-back programme is coming soon.
      </p>
    </div>
  );
}
