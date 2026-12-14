import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy } from "lucide-react";
import { PackSummaryPanel } from "@/components/builder/pack-summary";
import { Button } from "@/components/ui/button";
import { specToQuery } from "@/lib/builder/params";
import { features } from "@/lib/features";
import { buildOf, getPricing, getSharedConfig } from "@/server/builder";

export const metadata: Metadata = { title: "Shared battery pack" };

/** Read-only view of a saved design; "Duplicate & edit" opens a copy in the Builder. */
export default async function SharedPackPage({
  params,
}: {
  params: Promise<{ shareCode: string }>;
}) {
  if (!features.packBuilder) notFound();
  const { shareCode } = await params;
  const config = await getSharedConfig(shareCode);
  if (!config) notFound();
  const { spec, cell, built } = buildOf(config, await getPricing());

  return (
    <div className="container max-w-lg space-y-4 py-10">
      <header className="space-y-1">
        <h1 className="text-3xl">Shared battery pack</h1>
        <p className="text-sm text-neutral-500">Code {config.shareCode} · price as of today</p>
      </header>
      <div
        className="space-y-4 rounded-lg border border-border bg-white p-5 shadow-card"
        data-testid="pack-review"
      >
        <PackSummaryPanel spec={spec} cell={cell} built={built} />
        <Button asChild className="w-full">
          <Link href={`/pack-builder?${specToQuery(spec)}`}>
            <Copy className="h-4 w-4" aria-hidden /> Duplicate &amp; edit
          </Link>
        </Button>
      </div>
    </div>
  );
}
