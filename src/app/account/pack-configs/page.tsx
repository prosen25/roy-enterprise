import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { packName, packSummary } from "@/lib/battery-math/pack";
import { features } from "@/lib/features";
import { formatINR } from "@/lib/catalog/price";
import { formatDate } from "@/lib/orders/format";
import { deleteConfigAction } from "@/server/actions/builder";
import { buildOf, getPricing, listConfigs } from "@/server/builder";
import { requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "My saved packs" };

export default async function PackConfigsPage() {
  if (!features.packBuilder) notFound();
  const user = await requireCustomer("/account/pack-configs");
  const configs = await listConfigs(user.id);
  const pricing = configs.length ? await getPricing() : null;

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">My saved packs</h1>
      {configs.length === 0 ? (
        <EmptyState
          title="No saved packs yet"
          description="Design a pack and press Save to keep it here."
          action={
            <Button asChild>
              <Link href="/pack-builder">Open the Pack Builder</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-white shadow-card">
          {configs.map((c) => {
            const { spec, cell, built } = buildOf(c, pricing!);
            const name = packName(spec, built, cell);
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
                data-testid="pack-config"
              >
                <div className="text-sm">
                  <Link
                    href={`/pack-builder/${c.shareCode}`}
                    className="font-semibold text-primary-600 hover:underline"
                  >
                    {name}
                  </Link>
                  <p className="text-xs text-neutral-500">{packSummary(spec, built, cell)}</p>
                  <p className="text-xs text-neutral-500">
                    Saved {formatDate(c.createdAt)} · code {c.shareCode}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular text-sm font-semibold">
                    {formatINR(built.unitPrice)}
                  </span>
                  <form action={deleteConfigAction.bind(null, c.id)}>
                    <Button variant="link" size="sm" type="submit" aria-label={`Delete ${name}`}>
                      Delete
                    </Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
