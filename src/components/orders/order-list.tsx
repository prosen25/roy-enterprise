import Link from "next/link";
import { StatusChip } from "@/components/ui/status-chip";
import { formatINR } from "@/lib/catalog/price";
import { formatDate } from "@/lib/orders/format";
import type { OrderStatusCode } from "@/lib/orders/state";

type Row = {
  id: string;
  orderNo: string;
  createdAt: Date;
  total: number;
  status: OrderStatusCode;
  items: { qty: number }[];
};

/** FR-ORD-01: number, date, item count, total, status. */
export function OrderList({ orders, base = "/account/orders" }: { orders: Row[]; base?: string }) {
  return (
    <ul
      className="divide-y divide-border rounded-lg border border-border bg-white shadow-card"
      data-testid="order-list"
    >
      {orders.map((o) => {
        const count = o.items.reduce((s, i) => s + i.qty, 0);
        return (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
            <div>
              <Link
                href={`${base}/${o.orderNo}`}
                className="font-semibold text-primary-600 hover:underline"
              >
                {o.orderNo}
              </Link>
              <p className="text-xs text-neutral-500">
                {formatDate(o.createdAt)} · {count} item{count === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular font-semibold">{formatINR(o.total)}</span>
              <StatusChip status={o.status} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
