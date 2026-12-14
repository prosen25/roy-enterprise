import Link from "next/link";
import { StatusChip } from "@/components/ui/status-chip";
import { OrderSummary } from "@/components/cart/order-summary";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { formatINR } from "@/lib/catalog/price";
import { formatDateTime } from "@/lib/orders/format";
import { PAYMENT_LABELS } from "@/lib/orders/payment-methods";
import {
  configurationOf,
  type OrderWithDetails,
  type ShippingAddress,
} from "@/server/orders/service";

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-border bg-white p-5 shadow-card">
    <h2 className="mb-3 text-lg">{title}</h2>
    {children}
  </section>
);

/** Items, address, payment, price breakdown and timeline (FR-ORD-01). Shared with admin. */
export function OrderDetail({ order }: { order: OrderWithDetails }) {
  const a = order.shippingAddress as ShippingAddress;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <Panel title="Items">
          <ul className="divide-y divide-border text-sm">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-2">
                <span>
                  {i.name} × {i.qty}
                  {configurationOf(i) && (
                    <span className="block text-xs">{configurationOf(i)}</span>
                  )}
                  <span className="block text-xs text-neutral-500">
                    SKU {i.sku} · {formatINR(i.unitPrice)} each
                  </span>
                </span>
                <span className="tabular">{formatINR(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Tracking">
          {order.awbNumber && (
            <p className="mb-3 text-sm" data-testid="shipment">
              {order.courierName} · AWB <strong>{order.awbNumber}</strong>
            </p>
          )}
          <StatusTimeline status={order.status} events={order.events} />
        </Panel>
      </div>
      <div className="space-y-4">
        <Panel title="Summary">
          <p className="mb-3 flex items-center gap-2">
            <StatusChip status={order.status} />
          </p>
          <OrderSummary totals={order} couponCode={order.couponCode} />
        </Panel>
        <Panel title="Delivery address">
          <p className="text-sm">
            {a.name}, {a.phone}
            <br />
            {[a.line1, a.line2, a.city, a.state].filter(Boolean).join(", ")} {a.pincode}
          </p>
          {order.billingGstin && <p className="mt-1 text-sm">GSTIN {order.billingGstin}</p>}
        </Panel>
        <Panel title="Payment">
          <p className="text-sm">{PAYMENT_LABELS[order.paymentMethod]}</p>
          <ul className="mt-1 space-y-1 text-xs text-neutral-500">
            {order.payments.map((p) => (
              <li key={p.id}>
                {p.amount < 0 ? "Refund" : p.status === "SUCCESS" ? "Paid" : "Failed"}{" "}
                {formatINR(Math.abs(p.amount))} · {p.mockRef} · {formatDateTime(p.createdAt)}
              </li>
            ))}
          </ul>
        </Panel>
        <p className="text-xs text-neutral-500">
          Need help?{" "}
          <Link href="/contact" className="underline">
            Contact us
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
