import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, panel } from "@/components/admin/ui";
import { OrderList } from "@/components/orders/order-list";
import { formatDate } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Customer — Admin" };

/** Read-only; the credit adjustment and company arrive with their phases. */
export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await prisma.user.findFirst({
    where: { id, role: "CUSTOMER" },
    select: {
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      addresses: true,
      orders: { include: { items: true }, orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!c) notFound();

  return (
    <div className="space-y-4">
      <Link href="/admin/customers" className="text-sm text-primary-600 hover:underline">
        ← Customers
      </Link>
      <PageHeader
        title={c.name}
        description={`${c.email}${c.phone ? ` · ${c.phone}` : ""} · joined ${formatDate(c.createdAt)}`}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <section className={panel}>
          <h2 className="mb-2 text-lg">Green Credits</h2>
          <p className="text-sm text-neutral-500">
            Balance and manual adjustments arrive with the after-sales programme.
          </p>
        </section>
        <section className={panel}>
          <h2 className="mb-2 text-lg">Company</h2>
          <p className="text-sm text-neutral-500">
            Company accounts arrive with the business portal.
          </p>
        </section>
      </div>
      <section className={panel}>
        <h2 className="mb-2 text-lg">Addresses</h2>
        {c.addresses.length === 0 && <p className="text-sm text-neutral-500">None saved.</p>}
        <ul className="space-y-1 text-sm">
          {c.addresses.map((a) => (
            <li key={a.id}>
              <strong>{a.label}</strong>: {a.line1}, {a.city}, {a.state} {a.pincode}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg">Orders</h2>
        {c.orders.length ? (
          <OrderList orders={c.orders} base="/admin/orders" />
        ) : (
          <p className="text-sm text-neutral-500">No orders yet.</p>
        )}
      </section>
    </div>
  );
}
