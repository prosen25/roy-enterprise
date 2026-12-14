import type { Metadata } from "next";
import { OrderList } from "@/components/orders/order-list";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { expireFailedOrders } from "@/server/orders/service";
import { requireCartFeature } from "@/server/session";

export const metadata: Metadata = { title: "Orders — Admin" };

/** Minimal order admin (PLAN P2); filters arrive with the full console in P5. */
export default async function AdminOrdersPage() {
  requireCartFeature();
  await expireFailedOrders();
  const orders = await prisma.order.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Orders</h1>
      <p className="text-sm text-neutral-500">The 100 most recent orders.</p>
      {orders.length ? (
        <OrderList orders={orders} base="/admin/orders" />
      ) : (
        <EmptyState title="No orders yet" />
      )}
    </div>
  );
}
