import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PaymentPanel } from "@/components/checkout/payment-panel";
import { formatINR } from "@/lib/catalog/price";
import { prisma } from "@/lib/prisma";
import { PAYMENT_LABELS, paymentOptions } from "@/lib/orders/payment-methods";
import { isAwaitingPayment } from "@/lib/orders/state";
import { getOrder, isPackLine, type ShippingAddress } from "@/server/orders/service";
import { requireCartFeature, requireCustomer } from "@/server/session";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Payment" };

/** Mock payment screen and retry page (FR-CHK-04/05). */
export default async function PaymentPage({ params }: { params: Promise<{ orderId: string }> }) {
  requireCartFeature();
  const { orderId } = await params;
  const user = await requireCustomer(`/checkout/payment/${orderId}`);
  const order = await getOrder({ id: orderId }, user.id);
  if (!order) notFound();
  // A bank transfer is confirmed by an admin, not on this screen.
  const method = order.paymentMethod;
  if (!isAwaitingPayment(order.status) || method === "BANK_TRANSFER")
    redirect(`/account/orders/${order.orderNo}`);

  const { pincode } = order.shippingAddress as ShippingAddress;
  const pin = await prisma.pinCode.findUnique({ where: { pincode } });
  const options = paymentOptions({
    total: order.total,
    codAllowed: !!pin?.codAllowed,
    codLimit: (await getSettings()).codLimit,
    hasBuilderItems: order.items.some(isPackLine),
  });
  const failed = order.status === "PAYMENT_FAILED";
  const lastFailure = order.events.filter((e) => e.status === "PAYMENT_FAILED").pop();

  return (
    <div className="container max-w-lg space-y-4 py-10">
      <p className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
        <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden />
        Prototype — no real payment is processed
      </p>
      {failed && (
        <p
          role="alert"
          className="rounded-md border border-danger bg-red-50 p-3 text-sm font-medium text-danger"
        >
          {lastFailure?.note ?? "Payment failed"}. Try again, change the method or cancel within 24
          hours.
        </p>
      )}
      <Card>
        <CardHeader>
          <h1 className="text-2xl">
            {failed ? "Retry payment" : `Pay by ${PAYMENT_LABELS[order.paymentMethod]}`}
          </h1>
          <p className="text-sm text-neutral-500">Order {order.orderNo}</p>
          <p className="tabular font-heading text-3xl font-bold text-primary-700">
            {formatINR(order.total)}
          </p>
        </CardHeader>
        <CardContent>
          <PaymentPanel
            orderId={order.id}
            method={method}
            total={order.total}
            failed={failed}
            options={options}
          />
        </CardContent>
      </Card>
    </div>
  );
}
