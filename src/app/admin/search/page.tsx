import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, panel } from "@/components/admin/ui";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Search — Admin" };

/** Orders by number or email, products by name or SKU, customers by name or email (SPEC §7.1). */
export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const like = { contains: q, mode: "insensitive" as const };
  const [orders, products, customers] =
    q.length < 2
      ? [[], [], []]
      : await Promise.all([
          prisma.order.findMany({
            where: { OR: [{ orderNo: like }, { user: { email: like } }] },
            include: { user: { select: { email: true } } },
            orderBy: { createdAt: "desc" },
            take: 10,
          }),
          prisma.product.findMany({
            where: { OR: [{ name: like }, { sku: like }] },
            orderBy: { name: "asc" },
            take: 10,
          }),
          prisma.user.findMany({
            where: { role: "CUSTOMER", OR: [{ name: like }, { email: like }] },
            orderBy: { name: "asc" },
            take: 10,
          }),
        ]);

  const groups = [
    ["Orders", orders.map((o) => [`/admin/orders/${o.orderNo}`, o.orderNo, o.user.email])],
    ["Products", products.map((p) => [`/admin/products/${p.id}`, p.name, p.sku])],
    ["Customers", customers.map((c) => [`/admin/customers/${c.id}`, c.name, c.email])],
  ] as const;

  return (
    <div className="space-y-4">
      <PageHeader title={`Search: ${q}`} description="Up to 10 of each." />
      {groups.map(([title, rows]) => (
        <section key={title} className={panel} aria-label={title}>
          <h2 className="mb-2 text-lg">{title}</h2>
          {rows.length === 0 && <p className="text-sm text-neutral-500">No matches.</p>}
          <ul className="divide-y divide-border text-sm">
            {rows.map(([href, main, sub]) => (
              <li key={href} className="flex flex-wrap justify-between gap-2 py-2">
                <Link href={href!} className="font-semibold text-primary-600 hover:underline">
                  {main}
                </Link>
                <span className="text-neutral-500">{sub}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
