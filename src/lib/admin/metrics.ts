/** Dashboard aggregations (SPEC §7.10). Pure; "a day" is a calendar day in India. */
export const REVENUE_STATUSES = [
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

const DAY = 86_400_000;
const IST_OFFSET = 5.5 * 3_600_000;

/** `2026-12-14`, as dated in India. */
export const istDay = (d: Date) => new Date(d.getTime() + IST_OFFSET).toISOString().slice(0, 10);

/** The instant an Indian calendar day starts. */
export const istDayStart = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - IST_OFFSET);

/** The last `n` days ending today, oldest first. */
export const lastDays = (n: number, now: Date) =>
  Array.from({ length: n }, (_, i) => istDay(new Date(now.getTime() - (n - 1 - i) * DAY)));

export type MetricOrder = { total: number; status: string; createdAt: Date };

const counted = (o: MetricOrder) => (REVENUE_STATUSES as readonly string[]).includes(o.status);

export function revenueByDay(orders: MetricOrder[], now: Date, days = 30) {
  const byDay = new Map(lastDays(days, now).map((d) => [d, { day: d, revenue: 0, orders: 0 }]));
  for (const o of orders.filter(counted)) {
    const row = byDay.get(istDay(o.createdAt));
    if (!row) continue;
    row.revenue += o.total;
    row.orders++;
  }
  return [...byDay.values()];
}

/** Revenue today, over 7 and 30 days; orders placed today; average order value over 30 days. */
export function kpis(orders: MetricOrder[], now: Date) {
  const series = revenueByDay(orders, now, 30);
  const sum = (n: number) => series.slice(-n).reduce((s, d) => s + d.revenue, 0);
  const paid30 = series.reduce((s, d) => s + d.orders, 0);
  const today = istDay(now);
  return {
    revenueToday: sum(1),
    revenue7: sum(7),
    revenue30: sum(30),
    ordersToday: orders.filter((o) => o.status !== "CANCELLED" && istDay(o.createdAt) === today)
      .length,
    averageOrderValue: paid30 ? Math.round(sum(30) / paid30) : 0,
  };
}

export type SoldLine = { name: string; qty: number; lineTotal: number; couponShare: number };

/** Best sellers by revenue. */
export function topProducts(lines: SoldLine[], limit = 5) {
  const byName = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const l of lines) {
    const row = byName.get(l.name) ?? { name: l.name, qty: 0, revenue: 0 };
    row.qty += l.qty;
    row.revenue += l.lineTotal - l.couponShare;
    byName.set(l.name, row);
  }
  return [...byName.values()]
    .sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name))
    .slice(0, limit);
}
