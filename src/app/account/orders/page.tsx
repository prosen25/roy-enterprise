import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { OrderList } from "@/components/orders/order-list";
import { listOrders } from "@/server/orders/service";
import { requireCartFeature, requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  requireCartFeature();
  const user = await requireCustomer("/account/orders");
  const orders = await listOrders(user.id);
  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">My orders</h1>
      {orders.length ? (
        <OrderList orders={orders} />
      ) : (
        <EmptyState
          title="No orders yet"
          description="Your orders will appear here."
          action={
            <Button asChild>
              <Link href="/shop">Browse products</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
