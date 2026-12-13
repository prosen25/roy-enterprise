import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const { denied } = await searchParams;
  const session = await auth();
  const user = await prisma.user.findUnique({ where: { id: session!.user.id } });

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">My account</h1>
      {denied === "admin" && (
        <p
          role="alert"
          className="rounded-md border border-danger bg-red-50 p-3 text-sm font-medium text-danger"
        >
          You do not have access to the admin console.
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Welcome, {user?.name}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-neutral-500">Email</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Mobile</dt>
              <dd>{user?.phone ?? "—"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <nav aria-label="Account sections">
        <ul className="flex flex-wrap gap-3">
          <li>
            <Link
              href="/account/wishlist"
              className="rounded-md border border-border bg-white px-4 py-2 text-sm font-semibold text-primary-700 shadow-card hover:border-primary-600"
            >
              My wishlist
            </Link>
          </li>
        </ul>
      </nav>
      <EmptyState
        title="No orders yet"
        description="Orders, credits, warranty and quotes will appear here as those features are added."
      />
    </div>
  );
}
