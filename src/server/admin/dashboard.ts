import { prisma } from "@/lib/prisma";
import {
  istDayStart,
  kpis,
  lastDays,
  REVENUE_STATUSES,
  revenueByDay,
  topProducts,
} from "@/lib/admin/metrics";
import { ORDER_STATUSES } from "@/lib/orders/state";

/** Everything on `/admin` (SPEC §7.10). */
export async function getDashboard(now = new Date()) {
  const since = istDayStart(lastDays(30, now)[0]!);
  const [orders, statusGroups, lines, products, bankTransfers, searches] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: since } },
      select: { total: true, status: true, createdAt: true },
    }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.orderItem.findMany({
      where: { order: { createdAt: { gte: since }, status: { in: [...REVENUE_STATUSES] } } },
      select: { name: true, qty: true, lineTotal: true, couponShare: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      select: { stock: true, lowStockThreshold: true },
    }),
    prisma.order.count({ where: { paymentMethod: "BANK_TRANSFER", status: "PENDING_PAYMENT" } }),
    prisma.searchLog.groupBy({
      by: ["query"],
      where: { resultCount: 0, createdAt: { gte: since } },
      _count: { query: true },
      orderBy: [{ _count: { query: "desc" } }, { query: "asc" }],
      take: 8,
    }),
  ]);
  const count = new Map(statusGroups.map((g) => [g.status as string, g._count._all]));
  return {
    ...kpis(orders, now),
    series: revenueByDay(orders, now),
    statuses: ORDER_STATUSES.map((status) => ({ status, count: count.get(status) ?? 0 })),
    lowStock: products.filter((p) => p.stock <= p.lowStockThreshold).length,
    bankTransfers,
    top: topProducts(lines),
    searches: searches.map((s) => ({ query: s.query, count: s._count.query })),
  };
}
