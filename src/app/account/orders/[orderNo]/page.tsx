import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderDetail } from "@/components/orders/order-detail";
import { CancelOrder, ReorderButton } from "@/components/orders/order-actions";
import { formatDate } from "@/lib/orders/format";
import { canCustomerCancel, hasInvoice, isAwaitingPayment } from "@/lib/orders/state";
import { getOrder } from "@/server/orders/service";
import { requireCartFeature, requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({ params }: { params: Promise<{ orderNo: string }> }) {
  requireCartFeature();
  const { orderNo } = await params;
  const user = await requireCustomer(`/account/orders/${orderNo}`);
  const order = await getOrder({ orderNo }, user.id);
  if (!order) notFound();

  return (
    <div className="container space-y-6 py-10">
      <header>
        <Link href="/account/orders" className="text-sm text-primary-600 hover:underline">
          ← My orders
        </Link>
        <h1 className="text-3xl">Order {order.orderNo}</h1>
        <p className="text-sm text-neutral-500">Placed {formatDate(order.createdAt)}</p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {isAwaitingPayment(order.status) && (
          <Button asChild>
            <Link href={`/checkout/payment/${order.id}`}>Pay now</Link>
          </Button>
        )}
        {hasInvoice(order.status) && (
          <Button asChild variant="outline">
            <a href={`/order/${order.orderNo}/invoice`}>
              <Download className="h-4 w-4" aria-hidden /> Download invoice
            </a>
          </Button>
        )}
        <ReorderButton orderId={order.id} />
        {canCustomerCancel(order.status) && <CancelOrder orderId={order.id} />}
      </div>
      <OrderDetail order={order} />
    </div>
  );
}
