import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDetail } from "@/components/orders/order-detail";
import { prisma } from "@/lib/prisma";
import {
  canAdminCancel,
  hasInvoice,
  isAwaitingPayment,
  nextFulfilmentStatus,
} from "@/lib/orders/state";
import { getOrder } from "@/server/orders/service";
import { requireCartFeature } from "@/server/session";
import { AdminOrderActions } from "./admin-order-actions";

export const metadata: Metadata = { title: "Order — Admin" };

export default async function AdminOrderPage({ params }: { params: Promise<{ orderNo: string }> }) {
  requireCartFeature();
  const { orderNo } = await params;
  const order = await getOrder({ orderNo });
  if (!order) notFound();
  const customer = await prisma.user.findUnique({
    where: { id: order.userId },
    select: { name: true, email: true },
  });
  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="text-sm text-primary-600 hover:underline">
        ← Orders
      </Link>
      <h1 className="text-2xl">Order {order.orderNo}</h1>
      <p className="text-sm">
        {customer?.name} · {customer?.email}
        {hasInvoice(order.status) && (
          <>
            {" · "}
            <a href={`/order/${order.orderNo}/invoice`} className="text-primary-600 underline">
              Invoice
            </a>
          </>
        )}
      </p>
      <AdminOrderActions
        orderId={order.id}
        canAdvance={!!nextFulfilmentStatus(order.status)}
        canCancel={canAdminCancel(order.status)}
        canMarkPaid={order.paymentMethod === "BANK_TRANSFER" && isAwaitingPayment(order.status)}
      />
      <OrderDetail order={order} />
    </div>
  );
}
