import type { Metadata } from "next";
import Link from "next/link";
import { BarList, RevenueChart } from "@/components/admin/charts";
import { PageHeader, panel } from "@/components/admin/ui";
import { formatINR } from "@/lib/catalog/price";
import { STATUS_LABELS } from "@/lib/orders/state";
import { getDashboard } from "@/server/admin/dashboard";

export const metadata: Metadata = { title: "Admin dashboard" };

function Tile({
  label,
  value,
  note,
  href,
}: {
  label: string;
  value: string | number;
  note?: string;
  href?: string;
}) {
  const body = (
    <div className={`${panel} h-full p-4`} data-testid={`kpi-${label}`}>
      <p className="text-xs font-semibold text-neutral-500">{label}</p>
      <p className="tabular font-heading text-2xl font-bold text-primary-700">{value}</p>
      {note && <p className="text-xs text-neutral-500">{note}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-lg hover:ring-1 hover:ring-primary-600">
      {body}
    </Link>
  ) : (
    body
  );
}

const grid = "grid grid-cols-2 gap-3 md:grid-cols-3";

export default async function AdminDashboard() {
  const d = await getDashboard();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin dashboard"
        description="Revenue counts confirmed orders and later."
      />

      <section aria-label="Key figures" className={grid}>
        <Tile label="Revenue today" value={formatINR(d.revenueToday)} />
        <Tile label="Revenue, 7 days" value={formatINR(d.revenue7)} />
        <Tile label="Revenue, 30 days" value={formatINR(d.revenue30)} />
        <Tile label="Orders today" value={d.ordersToday} href="/admin/orders" />
        <Tile label="Average order value" value={formatINR(d.averageOrderValue)} note="30 days" />
        <Tile label="Business share" value="—" note="With the business portal" />
      </section>

      <section className={panel} aria-labelledby="revenue-heading">
        <h2 id="revenue-heading" className="mb-3 text-lg">
          Revenue by day, last 30 days
        </h2>
        <RevenueChart series={d.series} />
      </section>

      <section aria-labelledby="queues-heading" className="space-y-3">
        <h2 id="queues-heading" className="text-lg">
          Waiting for you
        </h2>
        <div className={grid}>
          <Tile label="Low-stock products" value={d.lowStock} href="/admin/inventory?low=1" />
          <Tile
            label="Bank transfers to confirm"
            value={d.bankTransfers}
            href="/admin/orders?method=BANK_TRANSFER&status=PENDING_PAYMENT"
          />
          <Tile label="Pending companies" value="—" note="With the business portal" />
          <Tile label="Quotes awaiting reply" value="—" note="With quotes" />
          <Tile label="Claims to review" value="—" note="With after-sales" />
          <Tile label="Pickups to schedule" value="—" note="With after-sales" />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={panel} aria-labelledby="status-heading">
          <h2 id="status-heading" className="mb-3 text-lg">
            Orders by status
          </h2>
          <BarList
            rows={d.statuses.map((s) => ({ label: STATUS_LABELS[s.status], value: s.count }))}
          />
        </section>
        <section className={panel} aria-labelledby="top-heading">
          <h2 id="top-heading" className="mb-3 text-lg">
            Top products, 30 days
          </h2>
          {d.top.length === 0 && <p className="text-sm text-neutral-500">No sales yet.</p>}
          <ol className="divide-y divide-border text-sm">
            {d.top.map((p) => (
              <li key={p.name} className="flex justify-between gap-3 py-2">
                <span>
                  {p.name} <span className="text-neutral-500">× {p.qty}</span>
                </span>
                <span className="tabular">{formatINR(p.revenue)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className={panel} aria-labelledby="search-heading">
          <h2 id="search-heading" className="mb-3 text-lg">
            Searches that found nothing
          </h2>
          {d.searches.length === 0 && <p className="text-sm text-neutral-500">None in 30 days.</p>}
          <ul className="divide-y divide-border text-sm">
            {d.searches.map((s) => (
              <li key={s.query} className="flex justify-between gap-3 py-2">
                <span className="break-all">{s.query}</span>
                <span className="tabular">{s.count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
