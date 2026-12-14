import type { Metadata } from "next";
import Link from "next/link";
import {
  Filters,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pager,
  Table,
  TextField,
} from "@/components/admin/ui";
import { formatDate } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Customers — Admin" };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page: p } = await searchParams;
  const like = { contains: q?.trim() ?? "", mode: "insensitive" as const };
  const where = {
    role: "CUSTOMER" as const,
    ...(q?.trim() ? { OR: [{ name: like }, { email: like }] } : {}),
  };
  const page = pageNumber(p);
  const [customers, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Customers" />
      <Filters>
        <TextField label="Name or email" name="q" defaultValue={q} />
      </Filters>
      <Table label="Customers" head={["Name", "Email", "Orders", "Joined"]}>
        {customers.map((c) => (
          <tr key={c.id}>
            <td>
              <Link
                href={`/admin/customers/${c.id}`}
                className="font-semibold text-primary-600 hover:underline"
              >
                {c.name}
              </Link>
            </td>
            <td>{c.email}</td>
            <td className="tabular">{c._count.orders}</td>
            <td>{formatDate(c.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={total} params={{ q }} />
    </div>
  );
}
