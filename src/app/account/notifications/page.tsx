import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/orders/format";
import { markAllReadAction } from "@/server/actions/account";
import { requireCartFeature, requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  requireCartFeature();
  const user = await requireCustomer("/account/notifications");
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="container max-w-3xl space-y-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Notifications</h1>
        {items.some((n) => !n.readAt) && (
          <form action={markAllReadAction}>
            <Button type="submit" variant="secondary" size="sm">
              Mark all read
            </Button>
          </form>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No notifications yet" />
      ) : (
        <ul
          className="divide-y divide-border rounded-lg border border-border bg-white shadow-card"
          data-testid="notification-list"
        >
          {items.map((n) => (
            <li key={n.id} className={n.readAt ? "p-4" : "bg-primary-100 p-4"}>
              <p className="text-sm font-semibold">
                {!n.readAt && <span className="sr-only">Unread: </span>}
                {n.link ? (
                  <Link href={n.link} className="hover:underline">
                    {n.title}
                  </Link>
                ) : (
                  n.title
                )}
              </p>
              <p className="text-sm">{n.body}</p>
              <p className={n.readAt ? "text-xs text-neutral-500" : "text-xs text-neutral-900"}>
                {formatDateTime(n.createdAt)}
                {n.channelsSimulated.length > 0 &&
                  ` · Simulated: ${n.channelsSimulated.join(", ")}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
