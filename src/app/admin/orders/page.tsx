import type { Metadata } from "next";
import type { OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import {
  Filters,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pager,
  SelectField,
  TextField,
} from "@/components/admin/ui";
import { OrderList } from "@/components/orders/order-list";
import { EmptyState } from "@/components/ui/empty-state";
import { istDayStart } from "@/lib/admin/metrics";
import { PAYMENT_LABELS } from "@/lib/orders/payment-methods";
import { ORDER_STATUSES, STATUS_LABELS } from "@/lib/orders/state";
import { prisma } from "@/lib/prisma";
import { expireFailedOrders } from "@/server/orders/service";
import { requireCartFeature } from "@/server/session";

export const metadata: Metadata = { title: "Orders — Admin" };

const day = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  requireCartFeature();
  await expireFailedOrders();
  const sp = await searchParams;
  const status = ORDER_STATUSES.find((s) => s === sp.status);
  const method = Object.keys(PAYMENT_LABELS).find((m) => m === sp.method);
  const from = day(sp.from);
  const to = day(sp.to);
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status: status as OrderStatus } : {}),
    ...(method ? { paymentMethod: method as PaymentMethod } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: istDayStart(from) } : {}),
            ...(to ? { lt: new Date(istDayStart(to).getTime() + 86_400_000) } : {}),
          },
        }
      : {}),
  };
  const page = pageNumber(sp.page);
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.order.count({ where }),
  ]);
  const params = { status, method, from, to };

  return (
    <div className="space-y-4">
      <PageHeader title="Orders" />
      <Filters>
        <SelectField
          label="Status"
          name="status"
          defaultValue={status ?? ""}
          options={[["", "Any"], ...ORDER_STATUSES.map((s) => [s, STATUS_LABELS[s]] as const)]}
        />
        <SelectField
          label="Payment"
          name="method"
          defaultValue={method ?? ""}
          options={[["", "Any"], ...Object.entries(PAYMENT_LABELS)]}
        />
        <TextField label="From" name="from" type="date" defaultValue={from} />
        <TextField label="To" name="to" type="date" defaultValue={to} />
      </Filters>
      {orders.length ? (
        <OrderList orders={orders} base="/admin/orders" />
      ) : (
        <EmptyState title="No orders match" />
      )}
      <Pager page={page} total={total} params={params} />
    </div>
  );
}
