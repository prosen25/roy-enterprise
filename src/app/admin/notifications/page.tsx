import type { Metadata } from "next";
import { PAGE_SIZE, PageHeader, pageNumber, Pager, Table } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Notifications — Admin" };

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = pageNumber((await searchParams).page);
  const [rows, total] = await Promise.all([
    prisma.notification.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.notification.count(),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications log"
        description="Every simulated email, SMS and WhatsApp message. Nothing is really sent."
      />
      <Table label="Notifications" head={["Time", "User", "Type", "Message", "Channels"]}>
        {rows.map((n) => (
          <tr key={n.id}>
            <td className="whitespace-nowrap">{formatDateTime(n.createdAt)}</td>
            <td>{n.user.email}</td>
            <td>{n.type}</td>
            <td>{n.title}</td>
            <td>{n.channelsSimulated.join(", ") || "In app only"}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} total={total} />
    </div>
  );
}
