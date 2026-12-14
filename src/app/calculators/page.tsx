import type { Metadata } from "next";
import Link from "next/link";
import { BackupCalculator, RangeCalculator } from "@/components/guided/calculators";
import { productKind, VEHICLES } from "@/lib/battery-math";
import { loadCatalog } from "@/server/catalog/queries";

export const metadata: Metadata = {
  title: "Backup and range calculators",
  description: "Work out the battery size for your home backup, or the range of an EV battery.",
};

// Reads the catalogue at request time, not at build time.
export const dynamic = "force-dynamic";

export default async function CalculatorsPage() {
  const catalog = await loadCatalog();
  const vehiclePacks = catalog
    .filter(
      (p) =>
        productKind(p) === "pack" &&
        p.capacityAh !== null &&
        p.applications.some((a) => (VEHICLES as readonly string[]).includes(a)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="container space-y-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl">Calculators</h1>
        <p className="text-sm text-neutral-500">
          Indicative figures. Prefer a guided answer?{" "}
          <Link href="/battery-finder" className="font-semibold text-primary-600 underline">
            Try the Battery Finder
          </Link>
          .
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <BackupCalculator products={catalog} />
        <RangeCalculator packs={vehiclePacks} />
      </div>
    </div>
  );
}
